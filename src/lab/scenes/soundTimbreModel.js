/**
 * soundTimbreModel.js — 「音色与波形」物理口径（纯函数，无副作用）
 *
 * 统一口径（人教版八年级上册 第二章 第 2 节 声音的特性 —— 音色）：
 *   - 音色：不同发声体发出的声音各有特色，它是辨别不同发声体的依据；音色由发声体的材料、结构决定。
 *   - 控制变量：四种音色都发同一个基音 440 Hz（标准音 A4，音调相同），
 *     示波器上峰高相同（振幅相同 → 响度相同），20 ms 内都是 8.8 个波；
 *     只有波形形状不同 → 音色不同。
 *   - 波形与谐波（泛音，拓展）：复杂波 = 基音 f₁（440 Hz）+ 频率是 f₁ 整数倍的泛音（谐波，n·f₁）。
 *       正弦波：只有基频 440 Hz（音叉 / 纯音，最纯净）；
 *       方波：只含奇次谐波 1、3、5、7、9 次，幅度 1、1/3、1/5、1/7、1/9（近似单簧管）；
 *       三角波：只含奇次谐波，幅度按 1/n² 快速衰减 1、1/9、1/25、1/49（近似长笛，柔和）；
 *       锯齿波：含全部整数次谐波 1~6 次，幅度 1、1/2、1/3…（近似小提琴，明亮）。
 *     （真实乐器频谱还随音区变化，这里用理想波形作“电子音色发生器”的近似模型。）
 *   - 等响度均衡：四种波形峰值都归一到 1 显示在示波器上；发声时按有效值（RMS）换算增益，
 *     让理想正弦 0.707·A、方波 1·A、三角 0.577·A、锯齿 0.577·A 的输出有效值相同（EQ_RMS），
 *     使“响度相同”在听感上尽量成立（设备喇叭仍会影响实际听感，课堂仅作示意）。
 *   - 周期 T = 1/f = 1/440 s ≈ 2.27 ms；示波器满屏 20 ms（时基 2 ms/格 × 10 格）内 8.8 个波。
 */

export const BASE_FREQ = 440 // Hz，标准音 A4（四种音色同一音调）
export const SCOPE_WINDOW_S = 0.02 // 示波器满屏 20 ms
export const SCOPE_DIV_X = 10 // 横向 10 格 → 时基 2 ms/格
export const SCOPE_MS_PER_DIV = (SCOPE_WINDOW_S * 1000) / SCOPE_DIV_X // 2 ms/格
export const PERIOD_S = 1 / BASE_FREQ // ≈ 0.002273 s
export const CYCLES_PER_WINDOW = +(BASE_FREQ * SCOPE_WINDOW_S).toFixed(2) // 8.8 个波
export const HARMONIC_COLUMNS = 6 // 频谱图横轴显示 1f ~ 6f

/** 示波器纵向：峰高 4 格（振幅相同 → 响度相同） */
export const PEAK_GRID = 4

/** 理想波形的谐波表：[次数 n, 相对幅度 amp] */
const HARMONICS = {
  sine: [[1, 1]],
  square: [[1, 1], [3, 1 / 3], [5, 1 / 5], [7, 1 / 7], [9, 1 / 9]],
  triangle: [[1, 1], [3, 1 / 9], [5, 1 / 25], [7, 1 / 49]],
  sawtooth: [[1, 1], [2, 1 / 2], [3, 1 / 3], [4, 1 / 4], [5, 1 / 5], [6, 1 / 6]],
}

export const TIMBRE_IDS = ['sine', 'square', 'triangle', 'sawtooth']

export const TIMBRES = [
  {
    id: 'sine',
    wave: '正弦波',
    source: '音叉',
    sourceLong: '音叉（金属叉臂振动）',
    shape: '圆滑单峰',
    shapeLong: '圆滑起伏的单峰曲线',
    harmonics: '只有基频 440 Hz',
    harmonicsShort: '只有基频',
    harmonicsLong: '只有 1 个频率：440 Hz 基音，没有泛音',
    timbreShort: '纯净',
    timbreWord: '纯净、柔和',
    color: '#4FC3F7',
  },
  {
    id: 'square',
    wave: '方波',
    source: '单簧管（近似）',
    sourceLong: '单簧管（簧片 + 管内空气柱）',
    shape: '平顶陡跳',
    shapeLong: '平顶、两侧陡直跳变',
    harmonics: '奇次谐波 1、3、5…',
    harmonicsShort: '奇次',
    harmonicsLong: '只含奇次谐波 1、3、5、7、9 次，幅度 1、1/3、1/5…',
    timbreShort: '空洞',
    timbreWord: '空洞、带鼻音',
    color: '#FFD54F',
  },
  {
    id: 'triangle',
    wave: '三角波',
    source: '长笛（近似）',
    sourceLong: '长笛（管内空气柱振动）',
    shape: '尖峰斜坡',
    shapeLong: '尖峰、斜坡组成，比方波柔和',
    harmonics: '奇次谐波，快速减弱',
    harmonicsShort: '奇次·弱',
    harmonicsLong: '只含奇次谐波 1、3、5、7 次，但按 1/n² 快速减弱（1、1/9、1/25…）',
    timbreShort: '柔和',
    timbreWord: '柔和、圆润',
    color: '#69F0AE',
  },
  {
    id: 'sawtooth',
    wave: '锯齿波',
    source: '小提琴（近似）',
    sourceLong: '小提琴（琴弦 + 共鸣箱）',
    shape: '缓升陡降',
    shapeLong: '斜线缓慢上升、突然回落，像锯齿',
    harmonics: '全部谐波 1~6 次',
    harmonicsShort: '全部',
    harmonicsLong: '含全部整数次谐波 1~6 次，幅度 1、1/2、1/3…',
    timbreShort: '明亮',
    timbreWord: '明亮、丰满',
    color: '#FF8A80',
  },
]

/** 取某种音色的参数（未知 id 回退到 sine） */
export function timbreOf(id) {
  return TIMBRES.find(t => t.id === id) || TIMBRES[0]
}

/** 谐波表：返回 [{ n, freq, amp }]（n 为谐波次数，freq = n·440 Hz） */
export function harmonicsOf(id) {
  const list = HARMONICS[id] || HARMONICS.sine
  return list.map(([n, amp]) => ({ n, freq: BASE_FREQ * n, amp }))
}

/** 频谱列（1f ~ 6f）的幅度数组，长度 HARMONIC_COLUMNS；没有的谐波记 0 */
export function spectrumColumns(id) {
  const cols = new Array(HARMONIC_COLUMNS).fill(0)
  for (const h of harmonicsOf(id)) {
    if (h.n <= HARMONIC_COLUMNS) cols[h.n - 1] = h.amp
  }
  return cols
}

/**
 * 理想波形：cycles 为相位（以周期为单位，可以是小数或负数），返回 [-1, 1]
 *   sine      sin(2πx)
 *   square    x < 0.5 → +1，否则 −1（平顶陡跳）
 *   triangle  0 → 0，0.25 → +1，0.5 → 0，0.75 → −1（尖峰斜坡）
 *   sawtooth  2x − 1（缓升陡降）
 */
export function waveValue(id, cycles) {
  const x = cycles - Math.floor(cycles)
  if (id === 'square') return x < 0.5 ? 1 : -1
  if (id === 'triangle') {
    if (x < 0.25) return 4 * x
    if (x < 0.75) return 2 - 4 * x
    return 4 * x - 4
  }
  if (id === 'sawtooth') return 2 * x - 1
  return Math.sin(2 * Math.PI * x)
}

/** 理想波形（峰值归一为 1）的有效值 RMS */
export function rmsOf(id) {
  if (id === 'square') return 1
  if (id === 'triangle' || id === 'sawtooth') return 1 / Math.sqrt(3)
  return 1 / Math.SQRT2
}

/** 等响度目标有效值（相对满度 1） */
export const EQ_RMS = 0.38

/** 发声增益：让四种波形的有效值都等于 EQ_RMS（四舍五入到 3 位小数） */
export function playGainOf(id) {
  return +Math.min(1, EQ_RMS / rmsOf(id)).toFixed(3)
}

/** 均衡后的实际有效值（自检用：四种音色应相等） */
export function balancedRmsOf(id) {
  return rmsOf(id) * playGainOf(id)
}

/** 示波器满屏 20 ms 内的波数（周期数） */
export function cyclesInWindow(freq = BASE_FREQ, windowS = SCOPE_WINDOW_S) {
  return +(freq * windowS).toFixed(2)
}