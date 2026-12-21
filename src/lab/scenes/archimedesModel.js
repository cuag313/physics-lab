/**
 * archimedesModel.js — 阿基米德原理（探究浮力的大小与排开液体所受重力的关系）口径唯一来源
 *
 * 力学第 9 项 · 初中力学 · 八年级下
 * 口径：g = 10 N/kg；ρ水 = 1000、ρ酒精 = 800、ρ盐水 = 1100 kg/m³；
 * 铝 ρ = 2700 kg/m³、铁 ρ = 7900 kg/m³；小桶重 G桶 = 0.30 N；弹簧测力计量程 0–5 N。
 * Tab1（四步演示）与 Tab2（NbArchimedesLab 实验台）全部从这里取值，禁止在组件里另写常数。
 */

export const G_ACC = 10
export const SCALE_MAX_N = 5
export const BUCKET_WEIGHT_N = 0.3
export const DEFICIT_CM3 = 40 // 溢水杯未装满时，水面上方空出来的体积（教学示意固定值）
export const BUCKET_INNER_CM2 = 26.4 // 小桶内底面积（内径 ≈ Ø5.8 cm），只用于画液面高度

export const LIQUIDS = [
  { id: 'water', name: '水', rho: 1000, tint: '#D2EAF8', deep: '#9FD0EA', cloth: '#E8F4FB' },
  { id: 'alcohol', name: '酒精', rho: 800, tint: '#ECEDDC', deep: '#CDD2AE', cloth: '#F4F4EA' },
  { id: 'brine', name: '盐水', rho: 1100, tint: '#C4E6EC', deep: '#8AC6D4', cloth: '#E4F3F6' },
]

// 三种物块（直径、高为画图真实尺寸；volumeCm3 为标称体积，与 πr²h 折算误差 ≤ 2%）
export const BLOCKS = [
  { id: 'alu100', name: '铝块', volumeCm3: 100, rho: 2700, diameterCm: 4.0, heightCm: 8.0, color: '#B9C3CD', dark: '#8D99A6', short: '铝块 100 cm³' },
  { id: 'alu150', name: '大铝块', volumeCm3: 150, rho: 2700, diameterCm: 4.8, heightCm: 8.3, color: '#B9C3CD', dark: '#8D99A6', short: '大铝块 150 cm³' },
  { id: 'iron50', name: '铁块', volumeCm3: 50, rho: 7900, diameterCm: 3.0, heightCm: 7.1, color: '#8E9BA8', dark: '#5F6C79', short: '铁块 50 cm³' },
]

export const LIQUID_IDS = LIQUIDS.map((l) => l.id)
export const BLOCK_IDS = BLOCKS.map((b) => b.id)
export const LIQUID_DEFAULT = 'water'
export const BLOCK_DEFAULT = 'alu100'
export const FULL_DEFAULT = true

function r3(x) { return Math.round(x * 1000) / 1000 }

export function liquidOf(id) {
  return LIQUIDS.find((l) => l.id === id) || LIQUIDS[0]
}
export function blockOf(id) {
  return BLOCKS.find((b) => b.id === id) || BLOCKS[0]
}

/** 物块在空气中的重力 G = ρ物·V·g（N） */
export function blockWeightN(blockId = BLOCK_DEFAULT) {
  const b = blockOf(blockId)
  return r3(b.rho * b.volumeCm3 * 1e-6 * G_ACC)
}

/** 浮力 F浮 = ρ液·g·V排（immersion：0 = 未浸入，1 = 完全浸没；部分浸入按体积比例） */
export function buoyancyN({ blockId = BLOCK_DEFAULT, liquidId = LIQUID_DEFAULT, immersion = 1 } = {}) {
  const b = blockOf(blockId)
  const l = liquidOf(liquidId)
  const im = Math.max(0, Math.min(1, immersion))
  return r3(l.rho * (b.volumeCm3 * im) * 1e-6 * G_ACC)
}

/** 把 V排 折算成“物块浸入的比例”（V排 = V·immersion） */
export function immersionForDisplaced(blockId = BLOCK_DEFAULT, displacedCm3 = 0) {
  const b = blockOf(blockId)
  return Math.max(0, Math.min(1, displacedCm3 / b.volumeCm3))
}

/**
 * 一次完整测量的全部读数（称重法 + 溢水杯接水）
 * @param {object} o { blockId, liquidId, full = true（溢水杯是否先装满水）, immersion = 1 }
 * @returns {{
 *   blockId, liquidId, full, immersion, blockName, liquidName, rhoLiquid, volumeCm3, displacedCm3,
 *   weightN, buoyN, springN, collectedCm3, displacedWeightN, bucketN, bucketFullN, diffN, ok
 * }}
 */
export function archState({ blockId = BLOCK_DEFAULT, liquidId = LIQUID_DEFAULT, full = FULL_DEFAULT, immersion = 1 } = {}) {
  const block = blockOf(blockId)
  const liquid = liquidOf(liquidId)
  const im = Math.max(0, Math.min(1, immersion))
  const displacedCm3 = r3(block.volumeCm3 * im)
  const weightN = r3(block.rho * block.volumeCm3 * 1e-6 * G_ACC)
  const buoyN = r3(liquid.rho * displacedCm3 * 1e-6 * G_ACC)
  const springN = r3(weightN - buoyN) // 浸没时测力计示数 F示
  // 溢水杯没装满：先有 DEFICIT_CM3 的水留在杯里“补空”，收集不到
  const collectedCm3 = full ? displacedCm3 : r3(Math.max(0, displacedCm3 - DEFICIT_CM3))
  const displacedWeightN = r3(liquid.rho * collectedCm3 * 1e-6 * G_ACC) // G排 = G桶+水 − G桶
  const bucketN = BUCKET_WEIGHT_N
  const bucketFullN = r3(bucketN + displacedWeightN)
  const diffN = r3(Math.abs(buoyN - displacedWeightN))
  const ok = diffN < 0.015 // 两位小数读数下「相等」的容差
  return {
    blockId, liquidId, full, immersion: im,
    blockName: block.name, liquidName: liquid.name, rhoLiquid: liquid.rho,
    volumeCm3: block.volumeCm3, displacedCm3,
    weightN, buoyN, springN,
    collectedCm3, displacedWeightN, bucketN, bucketFullN, diffN, ok,
  }
}

/* ---------------- 记录表 ---------------- */
export function trialKey(blockId = BLOCK_DEFAULT, liquidId = LIQUID_DEFAULT, full = true) {
  return `${blockId}|${liquidId}|${full ? 'full' : 'less'}`
}
export function makeTrialRecord(state) {
  return { key: trialKey(state.blockId, state.liquidId, state.full), ...state }
}
export function findTrialRecord(records, blockId, liquidId, full = true) {
  const k = trialKey(blockId, liquidId, full)
  return records.find((r) => r.key === k) || null
}

/**
 * 结论闸门（验证阿基米德原理）
 * 要得结论：① 至少 3 组“装满水”的正确数据（F浮 = G排）；② 至少换过 2 种液体；③ 至少换过 2 种物块。
 * 未装满水的 ⚠ 记录不计入结论，但保留在记录表里并在结论区点明“偏小”。
 */
export function concludeVerify(records) {
  const okRecs = records.filter((r) => r.ok)
  const bad = records.filter((r) => !r.ok)
  const okCount = okRecs.length
  const liquids = Array.from(new Set(okRecs.map((r) => r.liquidId)))
  const blocks = Array.from(new Set(okRecs.map((r) => r.blockId)))
  const liquidOk = liquids.length >= 2
  const blockOk = blocks.length >= 2
  const done = okCount >= 3 && liquidOk && blockOk

  // 同一物块、换液体（取第一组用过的物块里出现了 ≥2 种液体的那些记录）
  const liquidLine = (() => {
    for (const bid of blocks) {
      const rs = okRecs.filter((r) => r.blockId === bid)
      const ls = Array.from(new Set(rs.map((r) => r.liquidId)))
      if (ls.length >= 2) {
        const parts = ls.map((lid) => {
          const r = rs.find((x) => x.liquidId === lid)
          return `${r.liquidName} ${r.buoyN.toFixed(2)} N`
        })
        return `同一物块换液体：${parts.join(' → ')}（ρ液 越大，F浮 越大）`
      }
    }
    return ''
  })()
  // 同一液体、换物块
  const blockLine = (() => {
    for (const lid of liquids) {
      const rs = okRecs.filter((r) => r.liquidId === lid)
      const bs = Array.from(new Set(rs.map((r) => r.blockId)))
      if (bs.length >= 2) {
        const parts = bs.map((bid) => {
          const r = rs.find((x) => x.blockId === bid)
          return `${r.blockName}(${r.volumeCm3} cm³) ${r.buoyN.toFixed(2)} N`
        })
        return `同一液体换物块：${parts.join('、')}（F浮 只由 ρ液·V排 决定，与物重无关）`
      }
    }
    return ''
  })()

  const badNote = bad.length > 0
    ? `（记录表里有 ${bad.length} 组 ⚠ 未装满水的数据：G排 偏小 ${bad.reduce((m, r) => Math.max(m, r.diffN), 0).toFixed(2)} N，验证失败，不计入结论）`
    : ''
  const okText = `${okCount} 组“装满水”数据都满足 F浮 = G排（最大差 ${okRecs.length ? Math.max(...okRecs.map((r) => r.diffN)).toFixed(2) : '—'} N）`
  const summary = '阿基米德原理：浸在液体中的物体受到向上的浮力，浮力的大小等于它排开的液体所受的重力：F浮 = G排 = ρ液·g·V排。'

  let hint = ''
  if (!done) {
    const miss = []
    if (okCount < 3) miss.push(`还要 ${3 - okCount} 组“装满水”的正确数据（现 ${okCount}/3）`)
    if (!liquidOk) miss.push('同一物块换 2 种以上液体（如 水 → 酒精 / 盐水）')
    if (!blockOk) miss.push('同一液体换 2 种以上物块（如 铝块 → 大铝块 / 铁块）')
    hint = `${bad.length ? `⚠ 有 ${bad.length} 组未装满水、G排 偏小：把「溢水杯装满水 ✓」打开重测。` : ''}还差：${miss.join('；')}。`
  }
  return { done, okCount, badCount: bad.length, liquidOk, blockOk, okText, liquidLine, blockLine, badNote, summary, hint }
}

/* ---------------- 文案格式 ---------------- */
export function formatN(v) {
  if (v == null || Number.isNaN(v)) return '—'
  return `${Number(v).toFixed(2)} N`
}
export function formatCm3(v) {
  if (v == null || Number.isNaN(v)) return '—'
  const x = Math.round(Number(v) * 10) / 10
  return `${Number.isInteger(x) ? x : x.toFixed(1)} cm³`
}
export function formatGPerCm3(rho) {
  return `${(rho / 1000).toFixed(1)} g/cm³`
}