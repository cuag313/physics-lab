/**
 * soundPropagationModel — 「声音的产生与传播」物理口径（Tab1 实验演示 + Tab2 自己动手共用）
 *
 * 口径来源：人教版八年级上册第二章第 1 节
 *  1. 声音由物体的振动产生；振动停止，发声也停止。
 *  2. 声音的传播需要介质（气体、液体、固体都能传声）；真空不能传声。
 *  3. 真空铃实验是「实验 + 推理」（理想实验法）：
 *     抽气机不能把钟罩抽成绝对真空，最多抽到约 AIR_MIN（约 2%）空气；
 *     听到铃声随空气减少而减弱、电铃仍在振动 → 推理：若抽成真空则听不到 → 真空不能传声。
 *  4. 一些介质中的声速（m/s）：空气（15℃）340、水（常温）1500、铁（棒）5200。
 *     一般而言 v固 > v液 > v气（不是绝对，如软木约 500 m/s 小于水）；
 *     同种介质中温度越高，声速越大：v ≈ 331 + 0.6 T(℃)，15℃ → 340 m/s。
 *  5. 声波在空气中是纵波：空气分子在平衡位置附近左右振动，形成疏密相间向右传播的波动，
 *     传播的是振动形式和能量，空气本身不随声波迁移。波长 λ = v / f。
 */

/** 抽气机最多能把罩内空气抽到约 2%（真实抽气机抽不成绝对真空） */
export const AIR_MIN = 0.02
/** 抽气 100% → AIR_MIN 用时（秒，Tab2 交互节奏） */
export const PUMP_SECONDS = 6.5
/** 打开阀门放气 AIR_MIN → 100% 用时（秒） */
export const INFLATE_SECONDS = 4.0

export const SPEEDS = { air: 340, water: 1500, iron: 5200 }

export const MEDIA = [
  { key: 'iron', name: '铁（棒）', speed: 5200, color: '#C62828' },
  { key: 'water', name: '水（常温）', speed: 1500, color: '#1565C0' },
  { key: 'air', name: '空气（15℃）', speed: 340, color: '#2E7D32' },
]

export const clamp01 = v => Math.max(0, Math.min(1, v))

/** 空气中声速随温度的变化（经验式）：v ≈ 331 + 0.6·T(℃)，15℃ → 340 m/s */
export function speedAtTemp(T) {
  return 331 + 0.6 * T
}

/** 波长 λ = v / f（m） */
export function wavelength(v, f) {
  return v / f
}

/** 真空罩内空气占比 → 铃声强弱（相对值 0~1）：空气越稀薄，传出的铃声越弱 */
export function bellLevel(air) {
  return clamp01(air)
}

export function bellLevelPct(air) {
  return Math.round(bellLevel(air) * 100)
}

/** 相对满空气时降低的分贝数（负值），用于提示"比原来低约 xx dB" */
export function bellDropDb(air) {
  return Math.round(10 * Math.log10(Math.max(bellLevel(air), AIR_MIN)))
}

/**
 * 抽气 / 放气一步：air01 → 新值。
 * dir='pump'：1 → AIR_MIN（到 AIR_MIN 为止，不会到 0）；dir='inflate'：AIR_MIN → 1；否则不变。
 */
export function stepAir(air, dt, dir) {
  const a = clamp01(air)
  if (dir === 'pump') {
    const rate = (1 - AIR_MIN) / PUMP_SECONDS
    return Math.max(AIR_MIN, a - rate * Math.max(0, dt))
  }
  if (dir === 'inflate') {
    const rate = (1 - AIR_MIN) / INFLATE_SECONDS
    return Math.min(1, a + rate * Math.max(0, dt))
  }
  return a
}

/** 罩内是否已"几乎抽尽"（≤5%） */
export function isVacuumish(air) {
  return air <= 0.05
}

/** 声在介质中 t 秒传播的距离（m） */
export function travelDist(medium, t) {
  return (SPEEDS[medium] || 0) * t
}

/** 音叉敲击后自由振动的振幅（相对值 0~1）：指数衰减，敲响后还能响一阵 */
export function forkAmpFree(age, tau = 2.4) {
  if (age <= 0) return 0
  return Math.exp(-age / tau)
}

/** 用手按住音叉：振幅很快衰减到 0 → 振动停止，发声停止 */
export function forkAmpPressed(amp, dt, tau = 0.12) {
  return Math.max(0, amp) * Math.exp(-Math.max(0, dt) / tau)
}