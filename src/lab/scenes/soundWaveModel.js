/**
 * soundWaveModel — 「声波可视化与发声」物理口径（八年级上册·声现象）
 *
 * 统一口径：
 *  - 波形：正弦（理想纯音，只有基频）/ 方波（奇次谐波 1,3,5…，幅度∝1/n）/
 *          三角波（奇次谐波，幅度∝1/n²，衰减快）/ 锯齿波（全部谐波 1,2,3…，∝1/n）
 *  - 示波器：横轴时间、纵轴振幅（话筒把声振动转成变化的电压）
 *  - 频率 f 决定音调：f 越大，波形越密、周期 T 越小、音调越高；T = 1/f
 *  - 振幅 A 决定响度：f 相同时振幅越大、响度越大（响度还与距声源远近有关）
 *  - 波形（谐波成分）决定音色：f 相同、振幅相同时，波形不同 → 音色不同，由发声体决定
 *  - 声速取 15℃ 空气 v = 340 m/s：波长 λ = v / f
 *  - 人耳听觉范围 20 Hz ~ 20 000 Hz（<20 Hz 次声波，>20 000 Hz 超声波）
 */

export const SPEED_AIR = 340
export const HEAR_MIN = 20
export const HEAR_MAX = 20000

export const WAVE_TYPES = [
  {
    key: 'sine',
    name: '正弦波',
    short: '正弦',
    color: '#6FD3FF',
    colorDeep: '#1565C0',
    harm: '只有基频 f',
    desc: '只有基频，没有谐波——理想纯音（音叉发出的声音近似）',
  },
  {
    key: 'square',
    name: '方波',
    short: '方波',
    color: '#FF8A65',
    colorDeep: '#D84315',
    harm: '奇次谐波 1, 3, 5…（∝1/n）',
    desc: '“平顶陡边”，只含奇次谐波，幅度约按 1/n 衰减',
  },
  {
    key: 'triangle',
    name: '三角波',
    short: '三角',
    color: '#A5D6A7',
    colorDeep: '#2E7D32',
    harm: '奇次谐波（∝1/n²，衰减快）',
    desc: '“尖顶斜边”，只含奇次谐波，幅度约按 1/n² 快速衰减',
  },
  {
    key: 'sawtooth',
    name: '锯齿波',
    short: '锯齿',
    color: '#FFD54F',
    colorDeep: '#EF6C00',
    harm: '全部谐波 1, 2, 3…（∝1/n）',
    desc: '“斜坡陡降”，基频和全部整倍数谐波都有，约按 1/n 衰减',
  },
]

export const WAVE_MAP = Object.fromEntries(WAVE_TYPES.map(w => [w.key, w]))

export function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v))
}

/** 归一化波形采样：phase（弧度）→ [-1, 1] */
export function waveSample(type, phase) {
  const s = Math.sin(phase)
  if (type === 'square') return s >= 0 ? 1 : -1
  if (type === 'triangle') return (2 / Math.PI) * Math.asin(clamp(s, -1, 1))
  if (type === 'sawtooth') {
    const p = ((phase / (Math.PI * 2)) % 1 + 1) % 1
    return 2 * p - 1
  }
  return s
}

/** 谐波谱（相对基频幅度，n=1..nMax）：sine 只有 n=1；square/triangle 只有奇次；sawtooth 全有 */
export function harmonics(type, nMax = 7) {
  const out = []
  for (let n = 1; n <= nMax; n++) {
    let amp = 0
    if (type === 'sine') amp = n === 1 ? 1 : 0
    else if (type === 'square') amp = n % 2 === 1 ? 1 / n : 0
    else if (type === 'triangle') amp = n % 2 === 1 ? 1 / (n * n) : 0
    else amp = 1 / n
    out.push({ n, amp })
  }
  return out
}

/** 周期（毫秒） T = 1/f */
export function periodMs(f) {
  return 1000 / f
}

/** 波长（米） λ = v/f */
export function wavelengthM(f, v = SPEED_AIR) {
  return v / f
}

/** 是否在人耳听觉范围 20 Hz ~ 20 000 Hz */
export function inHearingRange(f) {
  return f >= HEAR_MIN && f <= HEAR_MAX
}

/** 定性音调词（仅用于界面提示，不代替具体频率） */
export function pitchWord(f) {
  if (f < 250) return '低'
  if (f < 500) return '中'
  return '高'
}

/** 两个频率叠加的拍频 f拍 = |f₁ − f₂|（Hz） */
export function beatFreq(f1, f2) {
  return Math.abs(f1 - f2)
}

/** 叠加两列同振幅、频率 f 与 f+df 的正弦波：t（秒）→ 归一化位移 [-1,1]，用于拍频波形预览 */
export function beatSample(f, df, t) {
  const w1 = Math.sin(2 * Math.PI * f * t)
  const w2 = Math.sin(2 * Math.PI * (f + df) * t)
  return (w1 + w2) / 2
}

/** 拍频包络：|cos(π·Δf·t)|（0..1），一个周期 = 1/Δf */
export function beatEnvelope(df, t) {
  return Math.abs(Math.cos(Math.PI * df * t))
}