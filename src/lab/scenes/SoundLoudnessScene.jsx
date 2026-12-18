import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundLoudnessLab from './NbSoundLoudnessLab'
import { chip } from './brownianRig'
import {
  FORK_FREQ, ampOf, ballOf,
  DISTANCES, dbAtDistance, relAmpAt, DB_SCALE, DB_MIN, DB_MAX,
} from './soundLoudnessModel'
import { createLoudTone } from './loudTone'

/**
 * SoundLoudnessScene — 「响度与振幅」（人教版八年级上册 第二章 第2节 声音的特性）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 音叉与乒乓球：轻敲（1 档）→ 振幅 0.15 mm、球弹开 1 cm、响度小；重敲（5 档）→ 0.75 mm、5 cm、响度大（转换法）
 *   ② 波形看振幅：示波器上同一 440 Hz（20 ms 内 8.8 个波，疏密相同），波峰低（小振幅）vs 波峰高（大振幅）
 *   ③ 响度与距离：1 m 80 dB → 2 m 74 dB → 4 m 68 dB，波形振幅 1 → 1/2 → 1/4，音调不变
 *   ④ 分贝与听力：30 dB 轻声细语 → 60 dB 正常谈话 → 90 dB 工厂车间 → 120 dB 痛阈；>90 dB 长时间伤听力
 *
 * Tab2 自己动手：NbSoundLoudnessLab（440 Hz 音叉 + 共鸣箱 + 悬挂乒乓球 + 话筒 + 示波器，1 cm = 8 px）。
 * 物理口径统一在 soundLoudnessModel.js；音效统一在 loudTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'

const DUR = [5.0, 5.4, 6.2, 7.4]

const STEPS = [
  { short: '① 音叉与乒乓球', name: '① 轻敲与重敲音叉：振幅越大，响度越大' },
  { short: '② 波形看振幅', name: '② 示波器看波形：振幅看高低，频率看疏密' },
  { short: '③ 响度与距离', name: '③ 响度与距离：越远越分散，响度越小' },
  { short: '④ 分贝与听力', name: '④ 响度级：分贝（dB）与听力保护' },
]

const STEP_GUIDE = {
  0: [
    '先看轻敲（1 档）：音叉被轻轻敲一下，叉臂振幅很小（约 0.15 mm，肉眼几乎看不清），悬挂的乒乓球被弹开约 1 cm，声音很小——响度小。',
    '再看重敲（5 档）：用力敲音叉，叉臂振幅变大（约 0.75 mm），乒乓球被弹开约 5 cm，声音明显变响——响度大。',
    '听一听：两次敲击是同一支音叉（440 Hz），音调高低相同，只是响度（声音大小）不同。',
    '想一想：为什么用乒乓球？音叉振幅太小看不清，用乒乓球被弹开的距离把振动“放大”显示——这就是转换法。',
    '结论：同一发声体、同一距离，振幅越大，响度越大；振幅越小，响度越小。',
  ],
  1: [
    '看左屏（小振幅）：音叉轻敲时，示波器上的波形上下起伏很小（波峰低、波谷浅），声音轻、响度小。',
    '看右屏（大振幅）：音叉重敲时，波形的波峰高、波谷深，声音响、响度大。',
    '数一数：两屏都是 20 ms 内 8.8 个波——疏密完全相同，说明频率都是 440 Hz，音调没变。',
    '比一比：波峰到平衡位置的高度就是振幅 A；振幅在波形上表现为“高低”，频率表现为“疏密”。',
    '结论：响度由振幅决定——振幅越大，响度越大；频率不变时，音调不变。',
  ],
  2: [
    '看 1 m 处：离声源近，声音集中，振幅最大，响度最大（约 80 dB）。',
    '走到 2 m 处：声音向更大范围分散，波形振幅减半，响度变小（约 74 dB，减小约 6 dB）。',
    '再走到 4 m 处：振幅再减半（是 1 m 处的 1/4），波形更扁，响度更小（约 68 dB）。',
    '注意：三个位置听的是同一支音叉（440 Hz），波形疏密没变——音调不变，只是响度变小。',
    '结论：距离声源越远，声音越分散，响度越小；响度还跟距离有关。',
  ],
  3: [
    '响度有强弱，人们用分贝（dB）来表示响度级。0 dB 是人耳刚能听到的最微弱声音（不是没有声音）。',
    '30 dB：轻声细语（图书馆、安静房间）；60 dB：正常谈话（两人面对面交谈）。',
    '90 dB：工厂车间、摩托车附近，长时间待在这样的环境里会损伤听力。',
    '120 dB：痛阈，耳朵会感到疼痛（爆竹、喷气发动机附近），瞬间就可能损伤听力。',
    '结论：分贝越大，响度越大；保护听力要远离噪声源、戴耳塞或耳罩、控制耳机音量。',
  ],
}

const STEP_NOTES = {
  0: [
    '本步是控制变量法：同一支音叉（440 Hz），只改变敲击力度（振幅），不改变频率，所以音调不变，只有响度变化。',
    '振幅 A 是叉臂振动偏离平衡位置的最大距离，实际只有零点几毫米，画面对叉臂振动做了放大和慢放示意。',
    '乒乓球被弹开的距离与音叉振幅成正比（转换法放大显示）；真实实验中乒乓球还会被连续弹击，这里只取最大弹开距离作示意。',
    '响度不仅与振幅有关，还与离声源的距离、声音的分散程度有关（见第③步）。',
  ],
  1: [
    '示波器横轴是时间（满屏 20 ms）：波形疏密由频率决定，440 Hz 的音叉在 20 ms 内振动 8.8 次，两屏疏密相同。',
    '纵轴是振动位移：波峰到平衡位置（中线）的高度表示振幅 A；振幅越大，波峰越高、波谷越深。',
    '只看波峰变高、疏密不变，说明：改的是振幅（响度），不是频率（音调）。',
    '易错：不能看波形“高”就说音调高。音调看疏密（频率），响度看高低（振幅）。',
  ],
  2: [
    '点声源在自由空间里向四周发出声波，离得越远，同样的能量分散到越大的球面上，所以声音越弱。',
    '距离增大到 2 倍，振幅（声压）减半，响度级约减小 6 dB：所以 1 m 80 dB、2 m 74 dB、4 m 68 dB。',
    '本步用“距离 1 m / 2 m / 4 m”理想化示意，忽略墙壁反射和空气吸收；播放电平按振幅比例衰减，仅作课堂示范。',
    '音调由频率决定：听到的声音变轻了，但音调高低并不改变。',
  ],
  3: [
    '分贝（dB）是响度级的单位，不是频率或音调的单位；数值越大，声音越强（响度越大）。',
    '0 dB 不是“没有声音”，而是人耳刚能听到的最微弱声音（约 1000 Hz 时的听阈）。',
    '长时间暴露在 90 dB 以上的声音中会损伤听力；遇到巨大声响要捂住耳朵、张嘴或远离。',
    '本演示播放的电平仅按档位示意，受设备音量影响，并不等于真实声压级；实际分贝要用声级计测量。',
  ],
}

const CONCLUSION = {
  0: '响度指声音的强弱（大小）。同一发声体、同一距离：振幅越大，响度越大；振幅越小，响度越小。音叉振幅很小不易观察，用悬挂的乒乓球被弹开的距离显示振幅大小——这是转换法。',
  1: '在示波器上，波形的疏密表示频率（决定音调），波峰的高低表示振幅（决定响度）。同一音叉（440 Hz）：振幅越大，波峰越高，响度越大；频率不变，疏密就不变，音调也不变。',
  2: '响度还与距离有关：距离声源越远，声音越分散，响度越小。点声源距离增大到 2 倍，振幅减半，响度级约减小 6 dB（80 → 74 → 68 dB）；频率不变，音调不变。',
  3: '响度级用分贝（dB）表示：0 dB 是人耳刚能听到的最微弱声音，60 dB 为正常谈话，90 dB 为工厂车间，120 dB 为痛阈。长时间处于 90 dB 以上会损伤听力，要远离噪声源、戴耳塞或耳罩、控制音量。',
}

const LESSON = {
  purpose: '响度（声音大小）由什么决定？怎样在示波器波形上区分振幅和频率？响度和距离有什么关系？分贝表示什么、怎样保护听力？',
  principle: '响度由发声体振动的振幅决定：同一发声体、同一距离，振幅越大，响度越大；振幅越小，响度越小。振幅 A 是物体偏离平衡位置的最大距离，在波形上是波峰（波谷）到平衡位置的高度；频率决定音调，在波形上是疏密。响度还与距离有关：点声源距离增大到 2 倍，振幅减半，响度级约减小 6 dB。响度级单位是分贝（dB），0 dB 为听觉下限，90 dB 以上长时间会损伤听力。音叉振幅很小，用乒乓球被弹开的距离显示振幅大小——转换法。',
  apparatus: '演示用 440 Hz 音叉、悬挂乒乓球、示波器（20 ms 窗）、分贝刻度；动手用 440 Hz 音叉（带共鸣箱）、铁架台与细线悬挂的乒乓球（Ø40 mm）、话筒、示波器（满屏 20 ms，纵向峰高 1~5 格）。',
}

const HANDS_ON = {
  task: '在右侧器材台按顺序点卡片装好「音叉 → 铁架台与乒乓球 → 话筒 → 示波器」，然后：① 拖动「敲击力度」滑块选择 1~5 档（很轻 ~ 很重）；② 点「▶ 敲击音叉」（或点画布上的敲击锤）——敲击锤挥上去敲叉臂，听声音大小，看乒乓球被弹开的距离、示波器波形的峰高、振幅 A 与响度级 dB；③ 至少试 3 个不同力度，记录力度、振幅 A、乒乓球弹开距离 s 与响度；④ 比一比：敲得越重，叉臂振幅、乒乓球弹开距离、波形峰高和声音响度怎样变化？频率（音调）变了吗？',
  apparatus: '音叉（440 Hz 标准音 A4，带木质共鸣箱 20×6 cm，音叉高约 10 cm）+ 橡胶敲击锤（木柄长约 8 cm）+ 铁架台（小型：底座 12×8 cm，立柱 25 cm，横杆约 20 cm）与细线（长 12 cm）悬挂的乒乓球（Ø40 mm，静止时贴在右叉臂上端）、桌面话筒（对准音叉拾音）、示波器（横轴满屏 20 ms，纵轴 5 格量程，每格 0.15 mm）。画布内 1 cm = 8 px：音叉高 80 px、乒乓球直径 32 px、细线 96 px、共鸣箱 160×48 px、铁架台底座宽 96 px、立柱高 200 px，全程 1:1。',
  tips: '按顺序装配（顺序不对会提示）。点「▶ 敲击音叉」或直接点画布上的敲击锤 / 音叉：敲击锤从桌面沿弧线挥到左叉臂外侧敲击，击中后音叉才开始振动、发声。敲得越重 → 音叉振幅越大 → 乒乓球被弹得越远 → 示波器波形峰高越高 → 响度越大（约 61~75 dB）；音叉频率始终是 440 Hz，波形疏密不变，音调不变。乒乓球被弹开的距离是把微小的叉臂振幅“放大”显示（转换法）。音叉叉臂振动为高频慢放并放大示意；喇叭播放音量仅按档位示意，不代表真实声压级；若听不出轻响差别，请调大设备音量或戴耳机（注意保护听力）。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const lerp = (a, b, u) => a + (b - a) * clamp01(u)

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
const S0 = { T_A: 0.35, T_B: 2.65, PLAY: 1.1 }
const S1 = { T_A: 0.35, T_B: 2.80, PLAY: 1.1 }
const S2 = { T_A: 0.35, T_B: 2.15, T_C: 3.95, PLAY: 0.9, P2: 0.75 }
const S3 = { START: 0.5, T30: 1.1, M60: 2.1, T60: 2.7, M90: 3.7, T90: 4.3, M120: 5.3, T120: 5.9 }

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur), events: [] }

  if (step === 0 || step === 1) {
    const S = step === 0 ? S0 : S1
    const playA = tt >= S.T_A && tt < S.T_A + S.PLAY
    const playB = tt >= S.T_B && tt < S.T_B + S.PLAY
    const progA = clamp01((tt - S.T_A) / (S.PLAY - 0.1))
    const progB = clamp01((tt - S.T_B) / (S.PLAY - 0.1))
    const playedA = tt >= S.T_A
    const playedB = tt >= S.T_B
    const events = run ? [
      { id: 'soft', t: S.T_A, kind: 'tone', freq: FORK_FREQ, level: step === 0 ? 0.2 : 0.22, dur: 0.9 },
      { id: 'loud', t: S.T_B, kind: 'tone', freq: FORK_FREQ, level: 0.95, dur: 0.9 },
    ] : []
    return { ...base, playA, playB, progA, progB, playedA, playedB, events }
  }

  if (step === 2) {
    const playA = tt >= S2.T_A && tt < S2.T_A + S2.PLAY
    const playB = tt >= S2.T_B && tt < S2.T_B + S2.P2
    const playC = tt >= S2.T_C && tt < S2.T_C + S2.P2
    const progA = clamp01((tt - S2.T_A) / (S2.PLAY - 0.1))
    const progB = clamp01((tt - S2.T_B) / (S2.P2 - 0.1))
    const progC = clamp01((tt - S2.T_C) / (S2.P2 - 0.1))
    const playedA = tt >= S2.T_A
    const playedB = tt >= S2.T_B
    const playedC = tt >= S2.T_C
    const events = run ? [
      { id: 'd1', t: S2.T_A, kind: 'tone', freq: FORK_FREQ, level: 0.9, dur: 0.78 },
      { id: 'd2', t: S2.T_B, kind: 'tone', freq: FORK_FREQ, level: 0.45, dur: 0.65 },
      { id: 'd4', t: S2.T_C, kind: 'tone', freq: FORK_FREQ, level: 0.23, dur: 0.65 },
    ] : []
    return { ...base, playA, playB, playC, progA, progB, progC, playedA, playedB, playedC, events }
  }

  /* step 3：分贝刻度 */
  let ptrDb = 0
  let idx = -1
  if (tt >= S3.START && tt < S3.T30) {
    ptrDb = lerp(0, 30, (tt - S3.START) / (S3.T30 - S3.START))
  } else if (tt >= S3.T30 && tt < S3.M60) {
    ptrDb = 30; idx = 0
  } else if (tt >= S3.M60 && tt < S3.T60) {
    ptrDb = lerp(30, 60, (tt - S3.M60) / (S3.T60 - S3.M60))
  } else if (tt >= S3.T60 && tt < S3.M90) {
    ptrDb = 60; idx = 1
  } else if (tt >= S3.M90 && tt < S3.T90) {
    ptrDb = lerp(60, 90, (tt - S3.M90) / (S3.T90 - S3.M90))
  } else if (tt >= S3.T90 && tt < S3.M120) {
    ptrDb = 90; idx = 2
  } else if (tt >= S3.M120 && tt < S3.T120) {
    ptrDb = lerp(90, 120, (tt - S3.M120) / (S3.T120 - S3.M120))
  } else if (tt >= S3.T120) {
    ptrDb = 120; idx = 3
  }
  const events = run ? [
    { id: 'db30', t: S3.T30 + 0.05, kind: 'tone', freq: FORK_FREQ, level: 0.1, dur: 0.7 },
    { id: 'db60', t: S3.T60 + 0.05, kind: 'tone', freq: FORK_FREQ, level: 0.38, dur: 0.75 },
    { id: 'db90', t: S3.T90 + 0.05, kind: 'tone', freq: FORK_FREQ, level: 0.88, dur: 0.7 },
    { id: 'db120', t: S3.T120 + 0.03, kind: 'tick', level: 0.5 },
  ] : []
  return { ...base, ptrDb, idx, events }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.playedA) return '轻敲（1 档）与重敲（5 档）音叉：听响度大小，看乒乓球弹开多远'
    if (!st.playedB) return `轻敲 1 档：振幅 ${ampOf(1)} mm → 乒乓球弹开 ${ballOf(1)} cm → 响度小${st.playA ? '（正在敲击…）' : ''}`
    if (st.playB) return `重敲 5 档：振幅 ${ampOf(5)} mm → 乒乓球弹开 ${ballOf(5)} cm → 响度大（正在敲击…）`
    return '敲击越用力 → 振幅越大 → 乒乓球弹得越远 → 响度越大（转换法）'
  }
  if (step === 1) {
    if (!st.playedA) return '同一 440 Hz：先听小振幅（响度小），再听大振幅（响度大）——只比波峰高低'
    if (!st.playedB) return `小振幅：波峰低、波谷浅 → 响度小${st.playA ? '（正在播放…）' : ''}`
    if (st.playB) return '大振幅：波峰高、波谷深 → 响度大（两屏疏密相同，都是 440 Hz）'
    return '振幅越大，响度越大；疏密不变（440 Hz），音调不变'
  }
  if (step === 2) {
    if (!st.playedA) return '同一支 440 Hz 音叉：依次在 1 m、2 m、4 m 处听，响度怎样变化？'
    if (!st.playedB) return `1 m 处：振幅最大 → 响度最大（约 80 dB）${st.playA ? '（正在播放…）' : ''}`
    if (!st.playedC) return `2 m 处：声音分散，振幅减半 → 响度减小（约 74 dB）${st.playB ? '（正在播放…）' : ''}`
    if (st.playC) return '4 m 处：振幅再减半（1/4）→ 响度更小（约 68 dB）（正在播放…）'
    return '距离声源越远，声音越分散、响度越小；音调不变（都是 440 Hz）'
  }
  const d = DB_SCALE[st.idx]
  if (st.idx === 0) return '30 dB · 轻声细语（图书馆、安静房间）——响度较小'
  if (st.idx === 1) return '60 dB · 正常谈话（两人面对面交谈）——响度适中'
  if (st.idx === 2) return '90 dB · 工厂车间、摩托车——长时间处于此环境会损伤听力'
  if (st.idx === 3) return `120 dB · 痛阈（耳朵疼痛）——瞬间可能损伤听力（不播放刺耳声）`
  return d ? '' : '响度级用分贝（dB）表示：0 dB 听觉下限 → 30 → 60 → 90 → 120 dB 痛阈'
}

/* ---------- 画布通用工具 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

function tag(ctx, x, y, text, {
  bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9, weight = 700,
} = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}

function tagRight(ctx, rightX, y, text, opts = {}) {
  const { fs = 10.5, padX = 9 } = opts
  ctx.save()
  ctx.font = `700 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

/** 在 [x, x+w] × [y-amp, y+amp] 内按时间窗口 tWin 画一段正弦波 */
function drawWave(ctx, x, y, w, amp, freq, tWin, {
  color = C_BLUE, lw = 2, alpha = 1, phase = 0, from = 0, to = 1, glow = false,
} = {}) {
  const t0 = clamp01(from)
  const t1 = clamp01(to)
  if (t1 <= t0) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (glow) {
    ctx.shadowColor = color
    ctx.shadowBlur = 8
  }
  ctx.beginPath()
  const px0 = x + t0 * w
  const px1 = x + t1 * w
  const steps = Math.max(2, Math.ceil(px1 - px0))
  for (let i = 0; i <= steps; i++) {
    const px = px0 + ((px1 - px0) * i) / steps
    const tt = ((px - x) / w) * tWin
    const yy = y - amp * Math.sin(2 * Math.PI * freq * tt + phase)
    if (i === 0) ctx.moveTo(px, yy)
    else ctx.lineTo(px, yy)
  }
  ctx.stroke()
  ctx.restore()
}

/** 波形条：白底/深色小示波窗 */
function drawWaveBox(ctx, x, y, w, h, { dark = false } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = dark ? '#0B1A14' : '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(110,220,160,0.5)' : '#CFD8DC'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.strokeStyle = dark ? 'rgba(110,220,160,0.14)' : 'rgba(120,144,156,0.16)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < 5; i++) {
    const xx = x + (w * i) / 5
    ctx.beginPath()
    ctx.moveTo(xx, y + 1)
    ctx.lineTo(xx, y + h - 1)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(x + 1, y + h / 2)
  ctx.lineTo(x + w - 1, y + h / 2)
  ctx.stroke()
  ctx.restore()
}

/** 示波器屏（Tab1 用）：网格 10 列 × 4 行 + 中线，返回内区 {ix, iw, iy} */
function drawScopeScreen(ctx, sx, sy, sw, sh, { cols = 10, rows = 4 } = {}) {
  ctx.save()
  rr(ctx, sx, sy, sw, sh, 7)
  const sg = ctx.createLinearGradient(0, sy, 0, sy + sh)
  sg.addColorStop(0, '#0D231B')
  sg.addColorStop(1, '#07120E')
  ctx.fillStyle = sg
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,210,160,0.55)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.save()
  rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 6)
  ctx.clip()
  ctx.strokeStyle = 'rgba(110,220,160,0.14)'
  ctx.lineWidth = 0.8
  for (let i = 1; i < cols; i++) {
    const gx = sx + (sw * i) / cols
    ctx.beginPath()
    ctx.moveTo(gx, sy)
    ctx.lineTo(gx, sy + sh)
    ctx.stroke()
  }
  for (let i = 1; i < rows; i++) {
    const gy = sy + (sh * i) / rows
    ctx.beginPath()
    ctx.moveTo(sx, gy)
    ctx.lineTo(sx + sw, gy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(110,220,160,0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(sx, sy + sh / 2)
  ctx.lineTo(sx + sw, sy + sh / 2)
  ctx.stroke()
  ctx.restore()
  ctx.restore()
  return { ix: sx + 6, iw: sw - 12, iy: sy + sh / 2 }
}

/* ---------- 手绘小器材：音叉、乒乓球、小喇叭 ---------- */
function drawMiniFork(ctx, cx, topY, { scale = 1, blur = 0, alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const hw = 7 * scale
  const botY = topY + 36 * scale
  /* 叉柄 */
  const stemG = ctx.createLinearGradient(cx - 2.5 * scale, 0, cx + 2.5 * scale, 0)
  stemG.addColorStop(0, '#9AA8B1')
  stemG.addColorStop(0.5, '#DDE5EA')
  stemG.addColorStop(1, '#72818B')
  ctx.fillStyle = stemG
  ctx.fillRect(cx - 2.3 * scale, botY, 4.6 * scale, 14 * scale)
  ctx.strokeStyle = '#3C4A54'
  ctx.lineWidth = 1
  ctx.strokeRect(cx - 2.3 * scale, botY, 4.6 * scale, 14 * scale)
  /* U 形叉臂 */
  if (blur > 0) {
    for (const sgn of [-1, 1]) {
      ctx.save()
      ctx.strokeStyle = '#9FB0BA'
      ctx.lineWidth = 4.2 * scale
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.globalAlpha *= 0.3
      ctx.beginPath()
      ctx.moveTo(cx - hw + sgn * blur, topY)
      ctx.lineTo(cx - hw + sgn * blur, topY + 29 * scale)
      ctx.quadraticCurveTo(cx - hw + sgn * blur, botY, cx - 2 * scale + sgn * blur * 0.5, botY)
      ctx.lineTo(cx + 2 * scale + sgn * blur * 0.5, botY)
      ctx.quadraticCurveTo(cx + hw + sgn * blur, botY, cx + hw + sgn * blur, topY + 29 * scale)
      ctx.lineTo(cx + hw + sgn * blur, topY)
      ctx.stroke()
      ctx.restore()
    }
  }
  const g = ctx.createLinearGradient(cx - hw, topY, cx + hw, botY)
  g.addColorStop(0, '#EDF2F5')
  g.addColorStop(0.45, '#B9C6CE')
  g.addColorStop(1, '#7F8E98')
  ctx.strokeStyle = g
  ctx.lineWidth = 4.2 * scale
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - hw, topY)
  ctx.lineTo(cx - hw, topY + 29 * scale)
  ctx.quadraticCurveTo(cx - hw, botY, cx - 2 * scale, botY)
  ctx.lineTo(cx + 2 * scale, botY)
  ctx.quadraticCurveTo(cx + hw, botY, cx + hw, topY + 29 * scale)
  ctx.lineTo(cx + hw, topY)
  ctx.stroke()
  /* 轮廓线 */
  ctx.strokeStyle = 'rgba(40,56,68,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

function drawPingBall(ctx, bx, by, r, { alpha = 1 } = {}) {
  ctx.save()
  ctx.globalAlpha *= alpha
  const g = ctx.createRadialGradient(bx - r * 0.35, by - r * 0.4, r * 0.15, bx, by, r * 1.05)
  g.addColorStop(0, '#FFFEF8')
  g.addColorStop(0.55, '#FBF3E2')
  g.addColorStop(1, '#DCC9A6')
  ctx.beginPath()
  ctx.arc(bx, by, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#8A7654'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 球面细线（乒乓球接缝示意） */
  ctx.beginPath()
  ctx.arc(bx, by, r * 0.62, -0.5, 0.7)
  ctx.strokeStyle = 'rgba(170,140,95,0.55)'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.restore()
}

/** 小喇叭（朝右）+ 声波弧，playing 时弧线加粗 */
function drawSpeakerMini(ctx, cx, cy, { color = C_ORANGE, playing = false, time = 0, arcs = 3 } = {}) {
  ctx.save()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.8
  ctx.lineJoin = 'round'
  rr(ctx, cx - 20, cy - 9, 12, 18, 2)
  ctx.fillStyle = '#F5F0E6'
  ctx.fill()
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 8, cy - 9)
  ctx.lineTo(cx + 2, cy - 17)
  ctx.lineTo(cx + 2, cy + 17)
  ctx.lineTo(cx - 8, cy + 9)
  ctx.closePath()
  ctx.fillStyle = '#FFE0B2'
  ctx.fill()
  ctx.stroke()
  const k = playing ? 0.62 + 0.38 * Math.abs(Math.sin(time * 13)) : 0.5
  for (let i = 0; i < arcs; i++) {
    ctx.beginPath()
    ctx.arc(cx + 5, cy, 8 + i * 6, -0.5, 0.5)
    ctx.strokeStyle = color
    ctx.lineWidth = playing ? 2 : 1.5
    ctx.globalAlpha = (0.92 - i * 0.2) * k
    ctx.stroke()
  }
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 音叉与乒乓球：轻敲（1 档）vs 重敲（5 档）
 * ============================================================ */
function drawStep0(ctx, st) {
  const CW = 290
  const TOP = -138
  const CH = 184
  const cards = [
    {
      x: -300, k: 1, freq: FORK_FREQ, color: C_BLUE,
      title: '轻敲音叉（1 档）', badge: '响度小 · 振幅小',
      badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      waveColor: '#4FC3F7', ampPx: 3.6, word: '响度：小',
      line1: '轻敲：振幅小（1 格）→ 响度小', line2: '乒乓球被弹开约 1 cm',
      playing: st.playA, prog: st.progA, played: st.playedA, startT: S0.T_A,
    },
    {
      x: 10, k: 5, freq: FORK_FREQ, color: C_ORANGE,
      title: '重敲音叉（5 档）', badge: '响度大 · 振幅大',
      badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      waveColor: '#FFB74D', ampPx: 18, word: '响度：大',
      line1: '重敲：振幅大（5 格）→ 响度大', line2: '乒乓球被弹开约 5 cm',
      playing: st.playB, prog: st.progB, played: st.playedB, startT: S0.T_B,
    },
  ]
  cards.forEach((c) => {
    const active = c.playing
    const sCm = ballOf(c.k)
    const ballR = 10
    const forkCx = c.x + 66
    const forkTop = TOP + 42
    const pivotY = TOP + 28
    const threadLen = 46
    const restX = forkCx + 7 + 2.1 + ballR // 右叉臂外缘 + 球半径（静止时贴住叉臂）
    /* 手绘示意图：弹开距离按 5 px/cm 放大显示（1 cm → 5 px，5 cm → 25 px），摆角由弧长/摆长决定 */
    const sPx = sCm * 5
    const thetaMax = Math.asin(Math.min(0.95, sPx / threadLen))
    /* 播放中：乒乓球随敲击摆动（衰减）；播放结束：定格在最大弹开位置；未敲：静止 */
    const localT = st.time - c.startT
    let thetaShow = 0
    let bob = 0
    if (active) {
      const dec = Math.exp(-1.3 * localT)
      thetaShow = thetaMax * dec * Math.sin((2 * Math.PI * localT) / 0.62 + 0.55)
      thetaShow = Math.max(0, thetaShow)
      bob = 2.5 * Math.abs(Math.sin((2 * Math.PI * localT) / 0.62))
    } else if (c.played) {
      thetaShow = thetaMax
      bob = 0
    }

    ctx.save()
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = active ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, c.title, c.x + 14, TOP + 16, { fs: 11.5, weight: 800, color: '#263238' })
    tagRight(ctx, c.x + CW - 10, TOP + 7, c.badge, {
      bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.2, h: 19, padX: 7,
    })

    /* 手绘实验区：悬挂乒乓球的音叉 */
    /* 支架横杆 + 悬点 */
    ctx.save()
    ctx.strokeStyle = '#90A4AE'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(forkCx - 22, pivotY)
    ctx.lineTo(restX + 14, pivotY)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(restX, pivotY, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#78909C'
    ctx.fill()
    ctx.restore()
    /* 音叉（敲击时带振动残影） */
    drawMiniFork(ctx, forkCx, forkTop, { scale: 1, blur: active ? 1.6 + c.k * 0.45 : 0 })
    if (active) {
      const k = 0.6 + 0.4 * Math.abs(Math.sin(st.time * 16))
      for (const sgn of [-1, 1]) {
        ctx.beginPath()
        ctx.arc(forkCx + sgn * 17, forkTop + 6, 5, sgn < 0 ? Math.PI - 0.55 : -0.55, sgn < 0 ? Math.PI + 0.55 : 0.55)
        ctx.strokeStyle = c.waveColor
        ctx.lineWidth = 1.5
        ctx.globalAlpha = k
        ctx.stroke()
        ctx.globalAlpha = 1
      }
    }
    /* 悬点到球心的线 + 乒乓球 */
    const ax = restX + threadLen * Math.sin(thetaShow)
    const ay = pivotY + threadLen * Math.cos(thetaShow) + bob
    ctx.save()
    ctx.strokeStyle = '#6D4C41'
    ctx.lineWidth = 1.1
    ctx.beginPath()
    ctx.moveTo(restX, pivotY)
    ctx.lineTo(ax, ay - ballR * Math.cos(thetaShow))
    ctx.stroke()
    ctx.restore()
    if (thetaShow > 0.01) {
      /* 静止位置虚影 + 弹开位移标注 */
      ctx.save()
      ctx.setLineDash([2.5, 2.5])
      ctx.strokeStyle = 'rgba(120,144,156,0.6)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(restX, pivotY + threadLen, ballR, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
    }
    drawPingBall(ctx, ax, ay, ballR)
    /* 弹开距离标注（两条竖虚线 + 箭头） */
    if (thetaShow > 0.01) {
      const baseY = pivotY + threadLen + ballR + 5
      ctx.save()
      ctx.strokeStyle = c.color
      ctx.fillStyle = c.color
      ctx.lineWidth = 1.1
      ctx.setLineDash([2, 2])
      ctx.beginPath()
      ctx.moveTo(restX, pivotY + threadLen + ballR)
      ctx.lineTo(restX, baseY + 3)
      ctx.moveTo(ax, ay + ballR)
      ctx.lineTo(ax, baseY + 3)
      ctx.stroke()
      ctx.setLineDash([])
      if (ax - restX > 1.5) {
        ctx.beginPath()
        ctx.moveTo(restX, baseY)
        ctx.lineTo(ax, baseY)
        ctx.stroke()
        ctx.beginPath()
        ctx.moveTo(ax, baseY)
        ctx.lineTo(ax - 3.6, baseY - 2.2)
        ctx.lineTo(ax - 3.6, baseY + 2.2)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
      lbl(ctx, `s = ${sCm} cm`, (restX + ax) / 2 + 2, baseY + 8, { fs: 7.2, weight: 800, color: c.color, align: 'center', font: MONO })
    }

    /* 右侧数据文字 */
    lbl(ctx, '音叉 440 Hz', c.x + 150, TOP + 46, { fs: 7.8, weight: 700, color: '#78909C' })
    lbl(ctx, `振幅 A = ${ampOf(c.k)} mm`, c.x + 150, TOP + 63, { fs: 9.6, weight: 800, color: c.color })
    lbl(ctx, `${c.word}`, c.x + 150, TOP + 80, { fs: 9.2, weight: 800, color: '#37474F' })
    lbl(ctx, `（示波器峰高 ${c.k} 格）`, c.x + 150, TOP + 93, { fs: 7.2, weight: 600, color: '#90A4AE' })

    /* 波形条（同一 20 ms 窗口、同一 440 Hz，只看振幅；右侧留出说明文字区） */
    const wx = c.x + 14
    const wy = TOP + 104
    const ww = CW - 28
    const wh = 42
    const labW = 80
    const waveW = ww - 8 - labW
    drawWaveBox(ctx, wx, wy, ww, wh, { dark: true })
    ctx.save()
    rr(ctx, wx + 1, wy + 1, ww - 2, wh - 2, 5)
    ctx.clip()
    drawWave(ctx, wx + 4, wy + wh / 2, waveW, c.ampPx, c.freq, 0.02, { color: c.waveColor, lw: 1.8, glow: active })
    if (active) {
      const px = wx + 4 + waveW * c.prog
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, wy + 3)
      ctx.lineTo(px, wy + wh - 3)
      ctx.stroke()
    }
    ctx.restore()
    const lxr = wx + ww - 6
    lbl(ctx, '20 ms 内', lxr, wy + 11, { fs: 6.6, color: 'rgba(200,230,201,0.85)', weight: 700, align: 'right', font: MONO })
    lbl(ctx, '8.8 个波', lxr, wy + 21, { fs: 6.6, color: 'rgba(200,230,201,0.85)', weight: 700, align: 'right', font: MONO })
    lbl(ctx, '440 Hz 不变', lxr, wy + 31, { fs: 6.4, color: 'rgba(255,213,79,0.9)', weight: 700, align: 'right' })

    lbl(ctx, c.line1, c.x + CW / 2, TOP + 158, { fs: 9.6, weight: 800, color: c.color, align: 'center' })
    lbl(ctx, c.line2, c.x + CW / 2, TOP + 173, { fs: 8.3, weight: 600, color: '#607D8B', align: 'center' })
    ctx.restore()
  })

  lbl(ctx, '敲击越用力 → 音叉振幅越大 → 乒乓球弹得越远 → 响度越大', 0, 94, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '转换法：音叉振幅很小（< 1 mm）不易观察，用乒乓球被弹开的距离显示振幅大小', 0, 116, { fs: 9.0, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ② 波形看振幅：小振幅 vs 大振幅（440 Hz 不变）
 * ============================================================ */
function drawStep1(ctx, st) {
  const CW = 290
  const TOP = -138
  const CH = 184
  const cards = [
    {
      x: -300, freq: FORK_FREQ, ampPx: 8, title: '小振幅：响度小', badge: '波峰低 · 响度小',
      color: '#4FC3F7', textColor: '#0D47A1', badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      line1: '振幅 A 小 → 响度小', line2: '波峰低、波谷浅；疏密不变',
      playing: st.playA, prog: st.progA, played: st.playedA, startT: S1.T_A,
      peakLabel: '波峰低 · 波谷浅',
    },
    {
      x: 10, freq: FORK_FREQ, ampPx: 27, title: '大振幅：响度大', badge: '波峰高 · 响度大',
      color: '#FFB74D', textColor: '#E65100', badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      line1: '振幅 A 大 → 响度大', line2: '波峰高、波谷深；疏密不变',
      playing: st.playB, prog: st.progB, played: st.playedB, startT: S1.T_B,
      peakLabel: '波峰高 · 波谷深',
    },
  ]
  cards.forEach((c) => {
    ctx.save()
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = c.playing ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = c.playing ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = c.playing ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, c.title, c.x + 14, TOP + 16, { fs: 11.5, weight: 800, color: '#263238' })
    tagRight(ctx, c.x + CW - 10, TOP + 7, c.badge, {
      bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.2, h: 19, padX: 7,
    })

    /* 示波器屏 */
    const sx = c.x + 14
    const sy = TOP + 34
    const sw = CW - 28
    const sh = 88
    const { ix, iw, iy } = drawScopeScreen(ctx, sx, sy, sw, sh, { cols: 10, rows: 4 })
    const wx = ix + 18 // 左侧留出振幅 A 标注区
    const ww = iw - 18
    ctx.save()
    rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 6)
    ctx.clip()
    drawWave(ctx, wx, iy, ww, c.ampPx, c.freq, 0.02, { color: c.color, lw: 1.9, glow: true })
    if (c.playing) {
      const px = wx + ww * c.prog
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, sy + 3)
      ctx.lineTo(px, sy + sh - 3)
      ctx.stroke()
    }
    /* 振幅 A 标注：平衡位置 → 波峰 的竖直双箭头（小振幅时缩短箭头避免挤成菱形） */
    const ax = sx + 16
    const crestY = iy - c.ampPx
    const hd = Math.min(3, Math.max(1.6, c.ampPx * 0.38))
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(ax, iy)
    ctx.lineTo(ax, crestY)
    ctx.moveTo(ax - 2.4, crestY + hd)
    ctx.lineTo(ax, crestY)
    ctx.lineTo(ax + 2.4, crestY + hd)
    ctx.moveTo(ax - 2.4, iy - hd)
    ctx.lineTo(ax, iy)
    ctx.lineTo(ax + 2.4, iy - hd)
    ctx.stroke()
    /* 平衡位置参考虚线 */
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'
    ctx.beginPath()
    ctx.moveTo(sx + 4, iy)
    ctx.lineTo(sx + sw - 4, iy)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, 'A', ax, Math.min(iy - c.ampPx - 9, iy - 12), { fs: 9, color: '#FFFFFF', weight: 800, align: 'center', font: MONO })
    ctx.restore()

    /* 屏内角标 */
    lbl(ctx, c.peakLabel, sx + sw - 5, sy + 10, { fs: 7.2, weight: 800, color: c.playing ? '#FFD54F' : '#FFFFFF', align: 'right' })
    lbl(ctx, '0', sx + 5, sy + sh - 7, { fs: 6.2, color: 'rgba(200,230,201,0.7)', weight: 700, font: MONO })
    lbl(ctx, '20 ms', sx + sw - 5, sy + sh - 7, { fs: 6.2, color: 'rgba(200,230,201,0.7)', weight: 700, align: 'right', font: MONO })

    lbl(ctx, c.line1, c.x + CW / 2, TOP + 140, { fs: 10, weight: 800, color: c.textColor, align: 'center' })
    lbl(ctx, c.line2, c.x + CW / 2, TOP + 156, { fs: 8.4, weight: 600, color: '#607D8B', align: 'center' })
    lbl(ctx, '频率 440 Hz 不变 → 音调不变', c.x + CW / 2, TOP + 172, { fs: 8.5, weight: 800, color: '#2E7D32', align: 'center' })
    ctx.restore()
  })

  lbl(ctx, '波形的疏密表示频率（音调）；波峰的高低（振幅）表示响度', 0, 94, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '同一音叉频率不变（440 Hz）：振幅变大，只是波峰变高，疏密和音调都不变', 0, 116, { fs: 9.0, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ③ 响度与距离：1 m / 2 m / 4 m
 * ============================================================ */
function drawStep2(ctx, st) {
  const CW = 190
  const TOP = -138
  const CH = 176
  const xs = [-300, -95, 110]
  const colors = ['#E65100', '#00796B', '#455A64']
  const waves = ['#FFB74D', '#4DD0E1', '#B0BEC5']
  const amps = [18, 9, 4.5]
  const states = [
    { playing: st.playA, prog: st.progA, played: st.playedA, dim: st.running && (st.playB || st.playC) },
    { playing: st.playB, prog: st.progB, played: st.playedB, dim: st.running && st.playC },
    { playing: st.playC, prog: st.progC, played: st.playedC, dim: false },
  ]
  const words1 = ['离得近，声音集中', '距离 2 倍，声音分散', '距离 4 倍，更分散']
  const words2 = ['响度最大（80 dB）', '振幅减半（约 74 dB）', '振幅为 1/4（约 68 dB）']

  DISTANCES.forEach((r, i) => {
    const c = { x: xs[i], color: colors[i], wave: waves[i], amp: amps[i] }
    const stt = states[i]
    const db = dbAtDistance(r)
    const ratio = relAmpAt(r)
    const ratioTxt = ratio === 1 ? '1' : ratio === 0.5 ? '1/2' : '1/4'
    ctx.save()
    ctx.globalAlpha = stt.dim ? 0.55 : 1
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = stt.playing ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = stt.playing ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = stt.playing ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, `距离 r = ${r} m`, c.x + 12, TOP + 16, { fs: 10.8, weight: 800, color: '#263238' })
    tagRight(ctx, c.x + CW - 8, TOP + 7, `${db} dB`, {
      bg: i === 0 ? '#FFF3E0' : i === 1 ? '#E0F2F1' : '#ECEFF1',
      stroke: i === 0 ? '#FFB74D' : i === 1 ? '#80CBC4' : '#B0BEC5',
      color: c.color, fs: 8.6, h: 19, padX: 7,
    })

    /* 小喇叭 + 声波弧（距离越远，弧线越稀、越淡） */
    drawSpeakerMini(ctx, c.x + 40, TOP + 56, { color: c.color, playing: stt.playing, time: st.time, arcs: i === 0 ? 3 : i === 1 ? 2 : 1 })
    /* 右侧相对振幅文字 */
    lbl(ctx, '振幅 A（相对）', c.x + CW - 10, TOP + 44, { fs: 7, weight: 700, color: '#90A4AE', align: 'right' })
    lbl(ctx, ratioTxt, c.x + CW - 10, TOP + 62, { fs: 13, weight: 800, color: c.color, align: 'right', font: MONO })
    lbl(ctx, i === 0 ? '（最大）' : i === 1 ? '（减半）' : '（再减半）', c.x + CW - 10, TOP + 78, { fs: 7, weight: 600, color: '#78909C', align: 'right' })

    /* 波形条：10 ms 内 4.4 个波（440 Hz），只看振幅；右侧留出说明文字区 */
    const wx = c.x + 12
    const wy = TOP + 86
    const ww = CW - 24
    const wh = 42
    const waveW = ww - 8 - 64
    drawWaveBox(ctx, wx, wy, ww, wh, { dark: true })
    ctx.save()
    rr(ctx, wx + 1, wy + 1, ww - 2, wh - 2, 5)
    ctx.clip()
    drawWave(ctx, wx + 4, wy + wh / 2, waveW, c.amp, FORK_FREQ, 0.01, { color: c.wave, lw: 1.7, glow: stt.playing })
    if (stt.playing) {
      const px = wx + 4 + waveW * stt.prog
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, wy + 3)
      ctx.lineTo(px, wy + wh - 3)
      ctx.stroke()
    }
    ctx.restore()
    const lxr = wx + ww - 5
    lbl(ctx, '10 ms 内', lxr, wy + 11, { fs: 6.0, color: 'rgba(200,230,201,0.85)', weight: 700, align: 'right' })
    lbl(ctx, '4.4 个波', lxr, wy + 21, { fs: 6.0, color: 'rgba(200,230,201,0.85)', weight: 700, align: 'right' })
    lbl(ctx, '440 Hz 不变', lxr, wy + 31, { fs: 5.8, color: 'rgba(255,213,79,0.9)', weight: 700, align: 'right' })

    lbl(ctx, words1[i], c.x + CW / 2, TOP + 142, { fs: 9.2, weight: 800, color: c.color, align: 'center' })
    lbl(ctx, words2[i], c.x + CW / 2, TOP + 158, { fs: 8.1, weight: 600, color: '#607D8B', align: 'center' })
    ctx.restore()
  })

  lbl(ctx, '距离声源越远，声音越分散，响度越小（音调不变，仍是 440 Hz）', 0, 88, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '点声源：距离每增大到 2 倍，振幅减半，响度约减小 6 dB（1 m 80 dB → 2 m 74 dB → 4 m 68 dB）', 0, 110, {
    fs: 8.8, color: '#607D8B', align: 'center', weight: 600,
  })
}

/* ============================================================
 * 步骤 ④ 分贝与听力保护
 * ============================================================ */
function drawStep3(ctx, st) {
  const x = -300
  const TOP = -138
  const CW = 600
  const CH = 200
  const idx = st.idx
  const badgeInfo = [
    { t: '轻声细语 · 30 dB', bg: '#E8F5E9', st: '#A5D6A7', c: '#1B5E20' },
    { t: '正常谈话 · 60 dB', bg: '#E3F2FD', st: '#90CAF9', c: '#1565C0' },
    { t: '工厂车间 · 90 dB（有害）', bg: '#FFF3E0', st: '#FFB74D', c: '#E65100' },
    { t: '痛阈 · 120 dB（危险）', bg: '#FFEBEE', st: '#EF9A9A', c: '#B71C1C' },
  ]
  const borderC = ['#A5D6A7', '#90CAF9', '#FFB74D', '#EF9A9A']

  ctx.save()
  rr(ctx, x, TOP, CW, CH, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = idx >= 0 ? borderC[idx] : '#CFD8DC'
  ctx.lineWidth = idx >= 0 ? 2.2 : 1.3
  ctx.stroke()

  lbl(ctx, `响度级：分贝（dB）　0 ~ 130 dB`, x + 16, TOP + 18, { fs: 11.8, weight: 800, color: '#263238' })
  if (idx >= 0) {
    const b = badgeInfo[idx]
    tagRight(ctx, x + CW - 12, TOP + 8, b.t, { bg: b.bg, stroke: b.st, color: b.c, fs: 8.6, h: 20, padX: 8 })
  } else {
    tagRight(ctx, x + CW - 12, TOP + 8, '扫过 0 ~ 120 dB', { bg: '#F5F7FA', stroke: '#CFD8DC', color: '#607D8B', fs: 8.6, h: 20, padX: 8 })
  }

  /* 分贝刻度条 */
  const bx0 = x + 34
  const bx1 = x + CW - 34
  const bw = bx1 - bx0
  const dx = db => bx0 + (db / DB_MAX) * bw
  const by = TOP + 64
  const bh = 18
  /* 三段色带：0~60 舒适（绿）、60~90 较吵（黄）、90~130 损伤听力（红） */
  rr(ctx, bx0, by - bh / 2, dx(60) - bx0, bh, 5)
  ctx.fillStyle = '#C8E6C9'
  ctx.fill()
  ctx.fillStyle = '#FFE082'
  ctx.fillRect(dx(60), by - bh / 2, dx(90) - dx(60), bh)
  rr(ctx, dx(90), by - bh / 2, bx1 - dx(90), bh, 5)
  ctx.fillStyle = '#FFCDD2'
  ctx.fill()
  rr(ctx, bx0, by - bh / 2, bw, bh, 9)
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 段名 */
  lbl(ctx, '舒适（< 60 dB）', (bx0 + dx(60)) / 2, by, { fs: 8.4, weight: 800, color: '#1B5E20', align: 'center' })
  lbl(ctx, '较吵（60~90 dB）', (dx(60) + dx(90)) / 2, by, { fs: 8.2, weight: 800, color: '#7A5C00', align: 'center' })
  lbl(ctx, '损伤听力（> 90 dB）', (dx(90) + bx1) / 2, by, { fs: 8.2, weight: 800, color: '#B71C1C', align: 'center' })
  /* 刻度：0 / 30 / 60 / 90 / 120 dB 与分界线 */
  for (const d of [30, 60, 90, 120]) {
    const px = dx(d)
    const key = d === 60 || d === 90
    ctx.save()
    if (key) ctx.setLineDash([4, 3])
    ctx.strokeStyle = key ? (d === 90 ? '#C62828' : '#6D4C41') : 'rgba(96,125,139,0.6)'
    ctx.lineWidth = key ? 1.4 : 1
    ctx.beginPath()
    ctx.moveTo(px, by - bh / 2 - (key ? 5 : 0))
    ctx.lineTo(px, by + bh / 2 + (key ? 4 : 3))
    ctx.stroke()
    ctx.restore()
  }
  lbl(ctx, `${DB_MIN}`, bx0, by + bh / 2 + 11, { fs: 7.6, weight: 800, color: '#607D8B', align: 'left', font: MONO })
  lbl(ctx, '30', dx(30), by + bh / 2 + 11, { fs: 7.4, weight: 700, color: '#78909C', align: 'center', font: MONO })
  lbl(ctx, '60', dx(60), by + bh / 2 + 11, { fs: 7.6, weight: 800, color: '#6D4C41', align: 'center', font: MONO })
  lbl(ctx, '90', dx(90), by + bh / 2 + 11, { fs: 7.6, weight: 800, color: '#C62828', align: 'center', font: MONO })
  lbl(ctx, '120 dB', dx(120), by + bh / 2 + 11, { fs: 7.6, weight: 800, color: '#B71C1C', align: 'center', font: MONO })
  lbl(ctx, '130', bx1, by + bh / 2 + 11, { fs: 7.2, weight: 700, color: '#90A4AE', align: 'right', font: MONO })

  /* 指针 */
  if (idx >= 0) {
    const px = dx(st.ptrDb)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(px, by - bh / 2 - 4)
    ctx.lineTo(px - 5.5, by - bh / 2 - 15)
    ctx.lineTo(px + 5.5, by - bh / 2 - 15)
    ctx.closePath()
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#E53935'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(px, by - bh / 2 - 4)
    ctx.lineTo(px, by + bh / 2 + 2)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, `${Math.round(st.ptrDb)} dB`, px, by - bh / 2 - 22, { fs: 8.2, weight: 800, color: '#E53935', align: 'center', font: MONO })
  }

  /* 4 个分贝实例卡 */
  const exs = [
    { db: 30, title: '轻声细语', sub: '30 dB · 图书馆', color: '#1B5E20', bg: '#F4FBF4', border: '#81C784', icon: 'whisper' },
    { db: 60, title: '正常谈话', sub: '60 dB · 面对面交谈', color: '#1565C0', bg: '#F3F8FE', border: '#64B5F6', icon: 'talk' },
    { db: 90, title: '工厂车间', sub: '90 dB · 久留伤听力', color: '#E65100', bg: '#FFF8EF', border: '#FFB74D', icon: 'factory' },
    { db: 120, title: '痛阈（耳朵疼）', sub: '120 dB · 爆竹/喷气机', color: '#B71C1C', bg: '#FEF4F4', border: '#EF9A9A', icon: 'bolt' },
  ]
  const ew = 138
  const eh = 56
  const ey = TOP + 96
  exs.forEach((e, i) => {
    const ex = x + 9 + i * (ew + 6)
    const on = idx === i
    rr(ctx, ex, ey, ew, eh, 8)
    ctx.fillStyle = on ? e.bg : '#FAFCFE'
    ctx.fill()
    ctx.strokeStyle = on ? e.border : '#E3EAF2'
    ctx.lineWidth = on ? 1.8 : 1.1
    ctx.stroke()
    const icx = ex + 20
    const icy = ey + eh / 2
    ctx.save()
    if (e.icon === 'whisper') {
      /* 小对话气泡 + 三个点 */
      rr(ctx, icx - 11, icy - 9, 22, 14, 5)
      ctx.fillStyle = 'rgba(46,125,50,0.16)'
      ctx.fill()
      ctx.strokeStyle = e.color
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(icx - 5, icy + 5)
      ctx.lineTo(icx - 7, icy + 10)
      ctx.lineTo(icx, icy + 5)
      ctx.stroke()
      ctx.fillStyle = e.color
      for (const dx2 of [-6, 0, 6]) {
        ctx.beginPath()
        ctx.arc(icx + dx2, icy - 2, 1.3, 0, Math.PI * 2)
        ctx.fill()
      }
    } else if (e.icon === 'talk') {
      rr(ctx, icx - 12, icy - 10, 18, 12, 4)
      ctx.fillStyle = 'rgba(21,101,192,0.16)'
      ctx.fill()
      ctx.strokeStyle = e.color
      ctx.lineWidth = 1.4
      ctx.stroke()
      rr(ctx, icx - 2, icy - 2, 15, 11, 4)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.stroke()
    } else if (e.icon === 'factory') {
      ctx.fillStyle = e.color
      ctx.beginPath()
      ctx.moveTo(icx - 12, icy + 9)
      ctx.lineTo(icx - 12, icy - 2)
      ctx.lineTo(icx - 4, icy - 8)
      ctx.lineTo(icx - 4, icy - 2)
      ctx.lineTo(icx + 4, icy - 8)
      ctx.lineTo(icx + 4, icy - 2)
      ctx.lineTo(icx + 12, icy - 2)
      ctx.lineTo(icx + 12, icy + 9)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      for (const wx2 of [-8, -2, 8]) ctx.fillRect(icx + wx2 - 1.5, icy + 2, 3, 4)
      ctx.fillStyle = e.color
      ctx.fillRect(icx - 10, icy - 13, 4, 12)
    } else {
      /* 闪电（痛阈） */
      ctx.fillStyle = e.color
      ctx.beginPath()
      ctx.moveTo(icx + 2, icy - 12)
      ctx.lineTo(icx - 8, icy + 1)
      ctx.lineTo(icx - 1, icy + 1)
      ctx.lineTo(icx - 3, icy + 12)
      ctx.lineTo(icx + 8, icy - 2)
      ctx.lineTo(icx + 1, icy - 2)
      ctx.closePath()
      ctx.fill()
    }
    ctx.restore()
    lbl(ctx, e.title, ex + 38, ey + 19, { fs: on ? 9.0 : 8.8, weight: 800, color: on ? e.color : '#37474F' })
    lbl(ctx, e.sub, ex + 38, ey + 37, { fs: 6.9, weight: 700, color: on ? e.color : '#78909C' })
  })

  lbl(ctx, '0 dB 不是没有声音，是人耳刚能听到的最微弱声音；长时间处于 90 dB 以上会损伤听力', x + CW / 2, TOP + 180, {
    fs: 8.5, color: '#607D8B', align: 'center', weight: 600,
  })
  ctx.restore()

  lbl(ctx, '响度级单位是分贝（dB）：0 dB 听觉下限，60 dB 正常谈话，120 dB 痛阈', 0, 86, { fs: 11.0, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '保护听力：远离噪声源、戴耳塞或耳罩、控制耳机音量（演示音量仅为档位示意）', 0, 107, { fs: 8.8, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#EEF5FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('响度与振幅 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（与 chip 的绘制字体同口径测量，长句自动缩字号） */
  const sum = summaryText(step, st)
  const chipFont = fs => `700 ${fs}px ${FONT}`
  ctx.save()
  ctx.font = chipFont(10.5)
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = chipFont(sumFs)
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function SoundLoudnessScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {} })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createLoudTone()
    return toneRef.current
  }

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => () => {
    if (toneRef.current) {
      toneRef.current.close()
      toneRef.current = null
    }
  }, [])

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      /* 同步一次性音效（点过演示按钮 unlock 后才发声） */
      const tone = toneRef.current
      if (tone && s.run && !st.done) {
        for (const ev of st.events) {
          if (s.t >= ev.t && !s.fired[ev.id]) {
            s.fired[ev.id] = true
            if (ev.kind === 'tone') tone.tone(ev.freq, ev.level || 0.8, { dur: ev.dur || 0.8 })
            else if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
          }
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.idx ?? ''}|${st.playA ? 1 : 0}${st.playB ? 1 : 0}${st.playC ? 1 : 0}${st.playedA ? 1 : 0}${st.playedB ? 1 : 0}${st.playedC ? 1 : 0}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
      if (toneRef.current) toneRef.current.stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.fired = {}
    }
    getTone().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 轻敲与重敲音叉，比响度',
    '▶ 看同一 440 Hz 的小振幅与大振幅',
    '▶ 听 1 m、2 m、4 m 处的响度',
    '▶ 扫一遍分贝刻度（0~120 dB）',
  ]
  const PRIMARY_RUN = [
    '轻敲 1 档 → 重敲 5 档…',
    '小振幅 → 大振幅（频率不变）…',
    '1 m → 2 m → 4 m…',
    '30 dB → 60 dB → 90 dB → 120 dB…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['轻敲（1 档）', st.playedA ? `${ampOf(1)} mm · 响度小` : '待敲击', st.playedA ? '#1565C0' : '#90A4AE'],
      ['重敲（5 档）', st.playedB ? `${ampOf(5)} mm · 响度大` : '待敲击', st.playedB ? '#E65100' : '#90A4AE'],
      ['结论', '振幅↑ 响度↑', '#2E7D32'],
    ]
    : step === 1
      ? [
        ['小振幅', '波峰低 · 响度小', '#1565C0'],
        ['大振幅', '波峰高 · 响度大', '#E65100'],
        ['频率 / 音调', '不变（440 Hz）', '#2E7D32'],
      ]
      : step === 2
        ? [
          ['1 m', '80 dB · 振幅 1', '#E65100'],
          ['2 m', '74 dB · 振幅 1/2', '#00796B'],
          ['4 m', '68 dB · 振幅 1/4', '#455A64'],
        ]
        : [
          ['0 dB', '刚能听到', '#2E7D32'],
          ['60 dB', '正常谈话', '#1565C0'],
          ['90 dB+', '损伤听力', '#C62828'],
        ]

  const footNote = step === 0
    ? '转换法：用乒乓球被弹开的距离显示音叉振幅大小'
    : step === 1
      ? '音调看疏密（频率），响度看高低（振幅）'
      : step === 2
        ? '距离越远越分散、响度越小；播放电平按振幅比例衰减'
        : '演示音量仅按档位示意，不代表真实声压级；保护听力'

  const title = '响度与振幅'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbSoundLoudnessLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }}
                  onClick={() => chooseStep(i)}
                >
                  {item.short}
                </button>
              ))}
              <button
                type="button"
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>🔊 响度与振幅</div>
                <div style={styles.panelSub}>振幅决定响度 · 波形高低与疏密 · 距离影响响度 · 分贝与听力</div>
              </div>
              <span style={styles.badge}>八年级上册</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}