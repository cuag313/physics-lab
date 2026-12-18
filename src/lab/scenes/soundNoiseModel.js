/**
 * soundNoiseModel — 「噪声的防治」物理口径（Tab1 实验演示 + Tab2 自己动手 共用）
 *
 * 口径（人教版八年级上册 第二章 第4节 噪声的危害和控制）：
 *   1. 物理学角度：发声体做无规则振动时发出的声音叫噪声（波形杂乱无章）；
 *      发声体做有规律振动时发出的声音是乐音（波形规则、有固定频率）。
 *   2. 环境保护角度：凡是妨碍人们正常休息、学习和工作的声音，以及对人们要听的声音
 *      产生干扰的声音，都属于噪声 —— 所以乐音在特定场合（如深夜窗外）也可能成为噪声。
 *   3. 声音强弱的等级用分贝（dB）表示：0 dB 是人耳刚能听到的最微弱声音（听觉下限），
 *      不是“没有声音”；30~40 dB 是较理想的安静环境；为保证休息和睡眠不超过 50 dB；
 *      为保证工作和学习不超过 70 dB；为保证听力不受损害不超过 90 dB；长期在 90 dB
 *      以上会严重影响听力。
 *   4. 控制噪声三条途径：声源处（防止噪声产生）、传播过程中（阻断噪声传播）、
 *      人耳处（防止噪声进入人耳）。
 *
 * Tab2 定量模型：baseDb 为“未采取任何防治措施时，放在听音位的声级计读数”；
 * 各措施按示例衰减量（约值）从 dB 数中减去：声源处 −10 dB、传播中 −12 dB、人耳处 −20 dB。
 * （dB 是对数单位：声级降低 10 dB，声音强度约变为原来的 1/10，故衰减量可直接相减。）
 */

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))

/* ---------- 声源（未防治时声级计读数，dB） ---------- */
export const NOISE_SOURCES = [
  {
    key: 'traffic',
    name: '交通噪声',
    short: '交通噪声',
    btn: '交通 70 dB',
    baseDb: 70,
    kind: 'noise',
    desc: '车流、鸣笛：发声体无规则振动，波形杂乱',
    place: '马路边（夜间影响休息）',
    color: '#FF8A65',
  },
  {
    key: 'drill',
    name: '施工电钻',
    short: '电钻',
    btn: '电钻 80 dB',
    baseDb: 80,
    kind: 'noise',
    desc: '电钻打孔：无规则振动，声级更高，更吵',
    place: '居民区旁工地（影响工作学习）',
    color: '#FFB74D',
  },
  {
    key: 'music',
    name: '广场音响',
    short: '广场音响',
    btn: '广场音响 65 dB',
    baseDb: 65,
    kind: 'music',
    desc: '播放音乐：发声体有规律振动，波形规则；但若吵到休息的人，也是噪声',
    place: '广场 / 窗外（深夜扰民）',
    color: '#6FD3FF',
  },
]
export const SOURCE_MAP = Object.fromEntries(NOISE_SOURCES.map(s => [s.key, s]))

/* ---------- 三条控制途径（示例衰减量，约值） ---------- */
export const MEASURES = [
  {
    key: 'source',
    zone: '声源处',
    name: '消声罩 / 禁鸣',
    short: '声源处',
    cut: 10,
    how: '防止噪声产生',
    examples: '消声器、禁止鸣笛、限时施工',
    color: '#FFB74D',
  },
  {
    key: 'path',
    zone: '传播中',
    name: '隔音板',
    short: '传播中',
    cut: 12,
    how: '阻断噪声传播',
    examples: '隔音墙、绿化带、关窗',
    color: '#6FD3FF',
  },
  {
    key: 'ear',
    zone: '人耳处',
    name: '隔音耳罩',
    short: '人耳处',
    cut: 20,
    how: '防止噪声进入人耳',
    examples: '耳塞、隔音耳罩、捂住耳朵',
    color: '#A5D6A7',
  },
]
export const MEASURE_MAP = Object.fromEntries(MEASURES.map(m => [m.key, m]))

/** 声级计读数：baseDb 依次减去已采取措施的衰减量（dB） */
export function receiverDb(sourceKey, active = {}) {
  const src = SOURCE_MAP[sourceKey] || NOISE_SOURCES[0]
  let L = src.baseDb
  for (const m of MEASURES) {
    if (active[m.key]) L -= m.cut
  }
  return L
}

/** 计算分解：用于画布“计算过程”和记录表 */
export function breakdown(sourceKey, active = {}) {
  const src = SOURCE_MAP[sourceKey] || NOISE_SOURCES[0]
  const cuts = MEASURES.map(m => (active[m.key] ? m.cut : 0))
  const db = src.baseDb - cuts.reduce((a, b) => a + b, 0)
  return { baseDb: src.baseDb, cuts, db }
}

/** 已减弱的分贝数 */
export function reducedDb(sourceKey, active = {}) {
  const src = SOURCE_MAP[sourceKey] || NOISE_SOURCES[0]
  return src.baseDb - receiverDb(sourceKey, active)
}

/* ---------- 声级等级与危害（dB） ---------- */
export function levelInfo(db) {
  if (db <= 0.5) {
    return {
      word: '听觉下限',
      color: '#43A047',
      bg: '#E8F5E9',
      tip: '0 dB 是人耳刚能听到的最微弱声音（听觉下限），不是没有声音',
    }
  }
  if (db < 30) {
    return { word: '极安静', color: '#43A047', bg: '#E8F5E9', tip: '极安静（如树叶沙沙声）' }
  }
  if (db <= 40) {
    return { word: '理想安静', color: '#2E7D32', bg: '#E8F5E9', tip: '30~40 dB：较理想的安静环境（如图书馆）' }
  }
  if (db <= 50) {
    return { word: '安静', color: '#7CB342', bg: '#F1F8E9', tip: '不超过 50 dB：能保证休息和睡眠' }
  }
  if (db <= 70) {
    return { word: '较吵', color: '#F57F17', bg: '#FFF8E1', tip: '超过 50 dB 影响休息；不超过 70 dB 还能保证工作和学习' }
  }
  if (db <= 90) {
    return { word: '很吵', color: '#E64A19', bg: '#FFF3E0', tip: '超过 70 dB 干扰工作学习；不超过 90 dB 可保护听力' }
  }
  return { word: '损伤听力', color: '#C62828', bg: '#FFEBEE', tip: '长期生活在 90 dB 以上会严重影响听力' }
}

/** 声级参考刻度（画布色带、图例共用） */
export const DB_STRIP = [
  { from: 0, to: 30, color: '#A5D6A7', label: '极安静' },
  { from: 30, to: 40, color: '#66BB6A', label: '理想安静' },
  { from: 40, to: 50, color: '#C5E1A5', label: '安静' },
  { from: 50, to: 70, color: '#FFE082', label: '较吵' },
  { from: 70, to: 90, color: '#FFB74D', label: '很吵' },
  { from: 90, to: 120, color: '#EF7A6A', label: '伤听力' },
]

/* ---------- 分贝的对数含义 ---------- */
export const dbToIntensity = db => Math.pow(10, db / 10)
export const intensityToDb = I => 10 * Math.log10(I)
/** 几个互不相干的声源同时发声的总声级（如两个 60 dB 声源叠加 ≈ 63 dB） */
export const combineDb = (...levels) => 10 * Math.log10(levels.reduce((s, d) => s + Math.pow(10, d / 10), 0))

/** 声级（dB）→ 音频增益（0..1，单调递增，供演示音效使用） */
export function dbToLevel(db, ref = 72, max = 0.9, floor = 0.018) {
  return clamp(max * Math.pow(10, (db - ref) / 20), floor, 1)
}

/* ---------- 波形采样：乐音（规则）vs 噪声（无规则） ---------- */
/** 规则波形：单一频率 f 的正弦曲线（有固定频率和周期） */
export function regularWave(t, f = 440) {
  return Math.sin(2 * Math.PI * f * t)
}

/**
 * 无规则波形（确定性实现，保证每次绘制一致）：
 * 6 个互不成整数倍的频率、不同相位叠加，宏观上找不到固定周期。
 */
export function irregularWave(t) {
  return (
    0.42 * Math.sin(2 * Math.PI * 173.0 * t + 0.3) +
    0.36 * Math.sin(2 * Math.PI * 289.7 * t + 1.1) +
    0.30 * Math.sin(2 * Math.PI * 431.3 * t + 2.4) +
    0.26 * Math.sin(2 * Math.PI * 577.1 * t + 0.8) +
    0.22 * Math.sin(2 * Math.PI * 733.9 * t + 1.9) +
    0.18 * Math.sin(2 * Math.PI * 911.3 * t + 2.9)
  ) / 1.25
}

export function waveSample(kind, t, f = 440) {
  return kind === 'noise' ? irregularWave(t) : regularWave(t, f)
}

/** 周期性误差：max|x(t+T) − x(t)|（T = 1/f）。规则波形 ≈ 0，无规则波形明显 > 0 */
export function periodicityError(fn, f = 440, n = 160) {
  const T = 1 / f
  let m = 0
  for (let i = 0; i < n; i++) {
    const t = 0.0123 + i * 0.00071
    m = Math.max(m, Math.abs(fn(t + T) - fn(t)))
  }
  return m
}

/* ---------- “小星星”旋律（广场音响 / Tab1 第④步共用） ---------- */
export const MELODY = [
  [523.25, 0.40], [523.25, 0.40], [783.99, 0.40], [783.99, 0.40],
  [880.0, 0.40], [880.0, 0.40], [783.99, 0.80],
  [698.46, 0.40], [698.46, 0.40], [659.25, 0.40], [659.25, 0.40],
  [587.33, 0.40], [587.33, 0.40], [523.25, 0.80],
]
export const MELODY_TOTAL = MELODY.reduce((s, [, d]) => s + d, 0)

/** t 秒时正在播放的音符频率（Hz） */
export function melodyFreq(t) {
  let x = ((t % MELODY_TOTAL) + MELODY_TOTAL) % MELODY_TOTAL
  for (const [freq, dur] of MELODY) {
    if (x < dur) return freq
    x -= dur
  }
  return MELODY[0][0]
}