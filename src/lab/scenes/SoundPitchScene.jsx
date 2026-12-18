import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundPitchLab from './NbSoundPitchLab'
import { chip } from './brownianRig'
import {
  AUDIBLE_MIN, AUDIBLE_MAX, rulerFreqInt,
} from './soundPitchModel'
import { createPitchTone } from './pitchTone'

/**
 * SoundPitchScene — 「音调与频率」（人教版八年级上册 第二章 第2节 声音的特性）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 音调的高低：220 Hz 与 880 Hz 对比，同一 20 ms 窗口内波形 4.4 个波 vs 17.6 个波（疏/密），听低/高
 *   ② 钢尺实验：伸出桌边 10 cm（长）→ 振动慢 → 65 Hz → 音调低；伸出 4 cm（短）→ 振动快 → 408 Hz → 音调高
 *   ③ 频率与周期：250 Hz ↔ T = 4 ms（20 ms 内 5 个全振动）；500 Hz ↔ T = 2 ms（10 个）；f = 1/T
 *   ④ 听觉范围：20 Hz ~ 20000 Hz；次声波（地震 10 Hz）、可听声（1000 Hz）、超声波（蝙蝠 30000 Hz）
 *
 * Tab2 自己动手：NbSoundPitchLab（30 cm 不锈钢直尺 + 压块 + 话筒 + 示波器，1 cm = 10 px 全程 1:1）。
 * 物理口径统一在 soundPitchModel.js；音效统一在 pitchTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1E88E5'
const C_ORANGE = '#E65100'

const DUR = [4.8, 6.0, 5.4, 6.0]

const STEPS = [
  { short: '① 音调的高低', name: '① 音调的高低：频率越高，音调越高' },
  { short: '② 钢尺实验', name: '② 钢尺伸出桌边：越短振动越快、音调越高' },
  { short: '③ 频率与周期', name: '③ 频率与周期：f = 1 / T' },
  { short: '④ 听觉范围', name: '④ 听觉范围：次声波、可听声与超声波' },
]

const STEP_GUIDE = {
  0: [
    '先听低音（220 Hz）：喇叭发出“低而粗”的声音，看右边波形——20 ms 内只有约 4.4 个波，波形稀疏。',
    '再听高音（880 Hz）：声音变“高而尖”，同一 20 ms 窗口内约有 17.6 个波，波形变密。',
    '对比两张卡：频率从 220 Hz 提高到 880 Hz，波形变密，音调变高；说明音调由频率决定。',
    '记住频率的含义：频率 f 是物体 1 s 内振动的次数，单位赫兹（Hz）。220 Hz = 每秒振动 220 次。',
    '结论：频率越高，音调越高；频率越低，音调越低。',
  ],
  1: [
    '看左图：钢尺压在桌边，伸出 10 cm（长）。拨动后尺子晃得慢——振动慢、频率低（约 65 Hz），声音低沉。',
    '看右图：钢尺伸出 4 cm（短）。拨动后尺子快速抖动——振动快、频率高（约 408 Hz），声音尖细。',
    '注意：两次拨动的幅度（用力大小）相近，只改变钢尺伸出桌边的长度，听音调的变化。',
    '比较波形：同一 20 ms 窗口里，65 Hz 只有 1 个多波，408 Hz 有 8 个多波——频率越高，波形越密。',
    '结论：钢尺伸出桌边越短，振动越快，频率越高，音调越高；伸出越长，音调越低。',
  ],
  2: [
    '看左屏：250 Hz 的声音在 20 ms 内正好有 5 个全振动，完成一次全振动的时间（周期 T）是 4 ms。',
    '看右屏：500 Hz 的声音在 20 ms 内有 10 个全振动，周期 T 是 2 ms——波形更密，周期更短。',
    '算一算：T = 1/f = 1/250 s = 0.004 s = 4 ms；反过来 f = 1/T = 1/0.004 s = 250 Hz。',
    '周期 T 越短 → 1 s 内振动次数越多 → 频率越高 → 音调越高。',
    '结论：频率 f 与周期 T 互为倒数：f = 1/T（T 的单位是秒 s）。',
  ],
  3: [
    '光点从左向右扫过频率轴：先进入 20 Hz 以下的区域——这是次声波，人耳听不到。',
    '继续往右：20 Hz ~ 20000 Hz 是人耳可听声的范围（如 1000 Hz），听一听这个声音。',
    '再往右：超过 20000 Hz 是超声波（如蝙蝠发出的 30000 Hz），人耳也听不到。',
    '次声波：地震、台风、大象等；超声波：蝙蝠、海豚的回声定位，声呐、超声清洗、B 超等。',
    '结论：人耳听觉范围 20 Hz ~ 20000 Hz；低于 20 Hz 是次声波，高于 20000 Hz 是超声波，人耳都听不到。',
  ],
}

const STEP_NOTES = {
  0: [
    '本步两个声音只改变频率（220 Hz → 880 Hz），响度保持相近，所以听到的是音调（高低）变化，不是响度（大小）变化。',
    '波形图为同一时间窗口 20 ms 内的理想正弦曲线：波越密（同时间内波的个数越多），频率越高。',
    '演示音效由电子振荡合成，是真实频率（可听）；手机/电脑小喇叭对 220 Hz 以下的低音还原较差。',
  ],
  1: [
    '钢尺伸出越长，振动越慢，频率越低，音调越低；伸出越短，振动越快，频率越高，音调越高。',
    '实验采用控制变量：两次拨动的力度（振幅）大致相同，只改变伸出桌边的长度。',
    '钢尺频率按悬臂梁一阶振动 f ∝ t/L² 估算（不锈钢 E = 200 GPa，ρ = 7850 kg/m³，厚 0.8 mm），65 Hz 与 408 Hz 为理论估算值。',
    '动画中钢尺的摆动已放慢便于观察，声音是真实频率；桌面部分必须压紧，否则整把尺子会跟着动、声音发闷。',
  ],
  2: [
    '周期 T：物体完成一次全振动所用的时间，单位秒（s）；频率 f：1 s 内完成全振动的次数，单位赫兹（Hz）。',
    'f 与 T 互为倒数：f = 1/T，T = 1/f。例：T = 0.004 s → f = 1/0.004 Hz = 250 Hz。',
    '示波器屏幕横轴是时间：本步两屏都是 20 ms（0.02 s），波形越密说明周期越短、频率越高。',
    '注意单位换算：4 ms = 0.004 s，计算 f = 1/T 时要把毫秒化成秒。',
  ],
  3: [
    '人耳听觉范围约 20 Hz ~ 20000 Hz，因年龄和个体略有差异；低于 20 Hz 叫次声波，高于 20000 Hz 叫超声波。',
    '次声波和超声波人耳都听不到，所以本步只在 1000 Hz（可听声）处发声；其余提示音只是光标“嗒”声。',
    '超声波有方向性好、穿透能力强等特点：蝙蝠、海豚回声定位，声呐测距测深，超声清洗、B 超、金属探伤。',
    '次声波传得远、不易被吸收：地震、台风、火山爆发、大象交流都伴随次声波。',
  ],
}

const CONCLUSION = {
  0: '音调指声音的高低，由发声体振动的频率决定：频率越高，音调越高；频率越低，音调越低。频率 f 是物体 1 s 内振动的次数，单位赫兹（Hz）。同一时间内波形越密，频率越高。',
  1: '拨动钢尺：伸出桌边越短，钢尺振动越快，频率越高，音调越高；伸出越长，振动越慢，频率越低，音调越低。音调由频率决定，与振幅（响度）无关。',
  2: '频率与周期互为倒数：f = 1/T。250 Hz 的周期 T = 0.004 s = 4 ms，500 Hz 的周期 T = 0.002 s = 2 ms；周期越短，频率越高，音调越高。',
  3: '人耳的听觉范围是 20 Hz ~ 20000 Hz。低于 20 Hz 的声波叫次声波，高于 20000 Hz 的叫超声波，人耳都听不到。蝙蝠、海豚用超声波回声定位；声呐、超声清洗、B 超也利用超声波；地震、台风、大象涉及次声波。',
}

const LESSON = {
  purpose: '声音的高低（音调）由什么决定？频率和周期是什么关系？怎样通过实验改变钢尺的音调？人耳能听到哪些频率的声音？',
  principle: '音调由发声体振动的频率决定，频率越高音调越高。频率 f 是物体 1 s 内振动的次数，单位 Hz；周期 T 是完成一次全振动的时间，f = 1/T。同一时间窗口内波形越密，频率越高。钢尺伸出桌边越短，振动越快，频率越高，音调越高（悬臂尺 f ∝ 1/L²）。人耳听觉范围 20 Hz ~ 20000 Hz：低于 20 Hz 为次声波，高于 20000 Hz 为超声波。',
  apparatus: '演示用 扬声器（220/880 Hz 纯音）、钢尺与桌边、示波器（250/500 Hz 波形）、频率轴与实例卡；动手用 30 cm 不锈钢直尺（30×2.5 cm，厚 0.8 mm）、压块、话筒、示波器。',
}

const HANDS_ON = {
  task: '在右侧器材台按顺序点卡片装好「钢尺 → 压块 → 话筒 → 示波器」，然后：① 拖动钢尺（或拖右侧滑块）改变伸出桌边的长度 L（3~15 cm）；② 点「▶ 拨动钢尺」（或直接点画布上伸出的尺子）听音调、看示波器波形和频率 f；③ 在 3~15 cm 之间试几个不同长度，记录 L、频率 f 与周期 T；④ 比一比：伸出越短，尺子振动越快还是越慢？频率、音调怎样变化？记录 ≥3 组数据后看结论。',
  apparatus: '钢尺（不锈钢直尺，长 30 cm、宽 2.5 cm、厚 0.8 mm，30 个 cm 刻度清晰）、压块（约 4×4 cm 铁块，压在桌面上把钢尺压紧）、话筒（桌面拾音，对准伸出的尺子）、示波器（时基 5 ms/格，满屏 50 ms，显示波形、周期 T 与频率 f）。画布内 1 cm = 10 px，钢尺全长 300 px 全程 1:1；伸出长度 3~15 cm 可调。',
  tips: '按顺序装配（顺序不对会提示）；拨动前先把压块压在桌边的钢尺上，否则整把尺子都振；钢尺伸出桌边越短 → 振动越快 → 频率越高 → 音调越高；频率按悬臂梁一阶弯曲振动理论 f = (1.8751²/2π)·t/L²·√(E/12ρ) 计算（理论估算值，忽略压块位置与桌面弹性影响）；画面里尺子振动是慢放示意，声音是真实频率；若听不到低音，可把音量开大或换用耳机。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const logLerp = (a, b, u) => Math.pow(10, Math.log10(a) + (Math.log10(b) - Math.log10(a)) * clamp01(u))

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
const S0 = { T_A: 0.35, T_B: 2.35, END: 4.5 }
const S1 = { T_A: 0.35, T_B: 3.05 }
const S2 = { T_A: 0.35, T_B: 2.75 }
const S3 = { T_START: 0.5, T_INFRA: 1.1, T_MOVE_H: 2.0, T_HUMAN: 2.6, T_MOVE_U: 3.5, T_ULTRA: 4.0 }

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur), events: [] }

  if (step === 0) {
    const playA = tt >= S0.T_A && tt < S0.T_A + 1.15
    const playB = tt >= S0.T_B && tt < S0.T_B + 1.15
    const progA = clamp01((tt - S0.T_A) / 1.0)
    const progB = clamp01((tt - S0.T_B) / 1.0)
    const playedA = tt >= S0.T_A
    const playedB = tt >= S0.T_B
    const events = run ? [
      { id: 'low', t: S0.T_A, kind: 'tone', freq: 220, level: 0.85, dur: 1.0 },
      { id: 'high', t: S0.T_B, kind: 'tone', freq: 880, level: 0.85, dur: 1.0 },
    ] : []
    return { ...base, playA, playB, progA, progB, playedA, playedB, events }
  }

  if (step === 1) {
    const startB = S1.T_B
    const vibA = tt >= S1.T_A && tt < startB - 0.35
    const vibB = tt >= startB && tt < dur - 0.2
    const localA = tt - S1.T_A
    const localB = tt - startB
    const playedA = tt >= S1.T_A
    const playedB = tt >= startB
    const events = run ? [
      { id: 'pluckA', t: S1.T_A, kind: 'pluck', freq: 65, level: 0.85 },
      { id: 'pluckB', t: S1.T_B, kind: 'pluck', freq: 408, level: 0.78 },
    ] : []
    return { ...base, vibA, vibB, localA, localB, playedA, playedB, events }
  }

  if (step === 2) {
    const playA = tt >= S2.T_A && tt < S2.T_A + 1.15
    const playB = tt >= S2.T_B && tt < S2.T_B + 1.15
    const progA = clamp01((tt - S2.T_A) / 1.0)
    const progB = clamp01((tt - S2.T_B) / 1.0)
    const events = run ? [
      { id: 't250', t: S2.T_A, kind: 'tone', freq: 250, level: 0.8, dur: 1.0 },
      { id: 't500', t: S2.T_B, kind: 'tone', freq: 500, level: 0.8, dur: 1.0 },
    ] : []
    return { ...base, playA, playB, progA, progB, events }
  }

  /* step 3：听觉范围 */
  let ptrF = 1
  let stage = 'idle'
  if (tt >= S3.T_START && tt < S3.T_INFRA) {
    ptrF = logLerp(1, 10, (tt - S3.T_START) / (S3.T_INFRA - S3.T_START))
    stage = 'move'
  } else if (tt >= S3.T_INFRA && tt < S3.T_MOVE_H) {
    ptrF = 10
    stage = 'infra'
  } else if (tt >= S3.T_MOVE_H && tt < S3.T_HUMAN) {
    ptrF = logLerp(10, 1000, (tt - S3.T_MOVE_H) / (S3.T_HUMAN - S3.T_MOVE_H))
    stage = 'move'
  } else if (tt >= S3.T_HUMAN && tt < S3.T_MOVE_U) {
    ptrF = 1000
    stage = 'human'
  } else if (tt >= S3.T_MOVE_U && tt < S3.T_ULTRA) {
    ptrF = logLerp(1000, 30000, (tt - S3.T_MOVE_U) / (S3.T_ULTRA - S3.T_MOVE_U))
    stage = 'move'
  } else if (tt >= S3.T_ULTRA) {
    ptrF = 30000
    stage = 'ultra'
  }
  const events = run ? [
    { id: 'tk1', t: S3.T_INFRA, kind: 'tick', level: 0.4 },
    { id: 'tk2', t: S3.T_HUMAN, kind: 'tick', level: 0.4 },
    { id: 'humanTone', t: S3.T_HUMAN + 0.05, kind: 'tone', freq: 1000, level: 0.5, dur: 0.6 },
    { id: 'tk3', t: S3.T_ULTRA, kind: 'tick', level: 0.4 },
  ] : []
  return { ...base, ptrF, stage, events }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.playedA) return '先听低音 220 Hz、再看高音 880 Hz：同一个 20 ms 窗口里，波形疏密有什么不同？'
    if (!st.playedB) return `低音 220 Hz：波形疏（20 ms 内 4.4 个波）→ 频率低 → 音调低${st.playA ? '（正在播放…）' : ''}`
    if (st.playB) return '高音 880 Hz：波形密（20 ms 内 17.6 个波）→ 频率高 → 音调高（正在播放…）'
    return '音调由频率决定：频率越高，音调越高；频率越低，音调越低'
  }
  if (step === 1) {
    if (!st.playedA) return '拨动伸出 10 cm 与 4 cm 的钢尺：听音调高低，看尺子振动快慢与波形疏密'
    if (!st.playedB) {
      return st.vibA
        ? '伸出 10 cm（长）：钢尺振动慢 → 频率 65 Hz → 音调低…'
        : '伸出 4 cm（短）：拨动后观察尺子振动快慢与音调…'
    }
    if (st.vibB) return '伸出 4 cm（短）：钢尺振动快 → 频率 408 Hz → 音调高…'
    if (st.localB > 0 && st.localB < 1.4) return '伸出 4 cm（短）：钢尺振动快 → 频率 408 Hz → 音调高…'
    return '钢尺伸出越短 → 振动越快 → 频率越高 → 音调越高（伸出越长 → 音调越低）'
  }
  if (step === 2) {
    if (st.time < S2.T_A) return '两屏都是 20 ms：数一数各有几个全振动，找出一个全振动的时间（周期 T）'
    if (st.time < S2.T_B) return `250 Hz：20 ms 内 5 个全振动，周期 T = 4 ms = 0.004 s → f = 1/T = 250 Hz${st.playA ? '（正在播放…）' : ''}`
    if (st.playB) return '500 Hz：20 ms 内 10 个全振动，周期 T = 2 ms = 0.002 s → f = 1/T = 500 Hz（正在播放…）'
    return '频率 f 与周期 T 互为倒数：f = 1 / T；周期越短，频率越高，音调越高'
  }
  if (st.stage === 'infra') return '10 Hz 属于次声波（低于 20 Hz）：地震、大象——人耳听不到'
  if (st.stage === 'human') return '1000 Hz 在人耳可听声范围 20 Hz ~ 20000 Hz 内——能听到'
  if (st.stage === 'ultra') return '30000 Hz 属于超声波（高于 20000 Hz）：蝙蝠、海豚、声呐——人耳听不到'
  return '人耳的听觉范围：20 Hz ~ 20000 Hz（低于 20 Hz 次声波，高于 20000 Hz 超声波）'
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

/** 在 [x, x+w] × [y-amp, y+amp] 内按时间窗口 tWin 画一段正弦波（可裁剪） */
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

/** 波形条：白底小示波窗 */
function drawWaveBox(ctx, x, y, w, h, { dark = false } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = dark ? '#0B1A14' : '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = dark ? 'rgba(110,220,160,0.5)' : '#CFD8DC'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 网格 */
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

/** 手绘小喇叭（朝右），playing 时画声波弧 */
function drawSpeaker(ctx, cx, cy, { playing = false, color = C_BLUE, time = 0 } = {}) {
  ctx.save()
  ctx.strokeStyle = INK
  ctx.fillStyle = '#ECEFF1'
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  /* 箱体 */
  rr(ctx, cx - 22, cy - 11, 15, 22, 2.5)
  ctx.fillStyle = '#F5F0E6'
  ctx.fill()
  ctx.stroke()
  /* 喇叭锥面 */
  ctx.beginPath()
  ctx.moveTo(cx - 7, cy - 11)
  ctx.lineTo(cx + 5, cy - 19)
  ctx.lineTo(cx + 5, cy + 19)
  ctx.lineTo(cx - 7, cy + 11)
  ctx.closePath()
  ctx.fillStyle = '#FFE0B2'
  ctx.fill()
  ctx.stroke()
  /* 纸盆圆 */
  ctx.beginPath()
  ctx.ellipse(cx + 5, cy, 3.2, 17, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#A1887F'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.4
  ctx.stroke()
  /* 声波弧 */
  const k = playing ? 0.65 + 0.35 * Math.abs(Math.sin(time * 14)) : 0.28
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    ctx.arc(cx + 8, cy, 9 + i * 6, -0.45, 0.45)
    ctx.strokeStyle = color
    ctx.lineWidth = playing ? 2.1 : 1.4
    ctx.globalAlpha = (playing ? 0.95 : 0.4) * k * (1 - i * 0.18)
    ctx.stroke()
  }
  ctx.restore()
}

/** 木头桌面（侧视）矩形 + 木纹 */
function drawDeskBlock(ctx, x0, x1, yTop, yBot) {
  ctx.save()
  rr(ctx, x0, yTop, x1 - x0, yBot - yTop, 2)
  const g = ctx.createLinearGradient(0, yTop, 0, yBot)
  g.addColorStop(0, '#E4C9A4')
  g.addColorStop(1, '#C79E72')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,80,40,0.28)'
  ctx.lineWidth = 1
  for (let i = 1; i < 3; i++) {
    const yy = yTop + ((yBot - yTop) * i) / 3
    ctx.beginPath()
    ctx.moveTo(x0 + 6, yy)
    ctx.lineTo(x1 - 8, yy + 1)
    ctx.stroke()
  }
  ctx.restore()
}

/** 压块（压在钢尺桌面部分上） */
function drawPressBlock(ctx, cx, baseY, w = 34, h = 15) {
  ctx.save()
  rr(ctx, cx - w / 2, baseY - h, w, h, 3)
  const g = ctx.createLinearGradient(0, baseY - h, 0, baseY)
  g.addColorStop(0, '#90A4AE')
  g.addColorStop(0.5, '#607D8B')
  g.addColorStop(1, '#455A64')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.6
  ctx.stroke()
  /* 顶面高光 */
  ctx.beginPath()
  ctx.moveTo(cx - w / 2 + 4, baseY - h + 3)
  ctx.lineTo(cx + w / 2 - 6, baseY - h + 3)
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 音调的高低：220 Hz vs 880 Hz
 * ============================================================ */
function drawStep0(ctx, st) {
  const CW = 290
  const TOP = -138
  const CH = 184
  const cards = [
    {
      x: -300, freq: 220, title: '低音：220 Hz', badge: '音调低 · 波形疏', waveColor: C_BLUE,
      badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      cycles: '4.4 个波', waveWord: '波形疏',
      line1: '频率低（220 Hz）→ 音调低', line2: '每秒振动 220 次，波形疏、振动慢',
      playing: st.playA, prog: st.progA, played: st.playedA, barP: 1 / 3,
    },
    {
      x: 10, freq: 880, title: '高音：880 Hz', badge: '音调高 · 波形密', waveColor: C_ORANGE,
      badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      cycles: '17.6 个波', waveWord: '波形密',
      line1: '频率高（880 Hz）→ 音调高', line2: '每秒振动 880 次，波形密、振动快',
      playing: st.playB, prog: st.progB, played: st.playedB, barP: 1,
    },
  ]
  cards.forEach((c) => {
    const active = c.playing
    ctx.save()
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = active ? 2.2 : 1.3
    ctx.stroke()

    /* 标题与徽标 */
    lbl(ctx, c.title, c.x + 14, TOP + 16, { fs: 11.5, weight: 800, color: '#263238' })
    tagRight(ctx, c.x + CW - 10, TOP + 7, c.badge, {
      bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.2, h: 19, padX: 7,
    })

    /* 喇叭 */
    drawSpeaker(ctx, c.x + 44, TOP + 66, { playing: c.playing, color: c.waveColor, time: st.time })

    /* 波形窗（20 ms） */
    const wx = c.x + 84
    const wy = TOP + 38
    const ww = 192
    const wh = 52
    drawWaveBox(ctx, wx, wy, ww, wh)
    ctx.save()
    rr(ctx, wx + 1, wy + 1, ww - 2, wh - 2, 5)
    ctx.clip()
    drawWave(ctx, wx + 4, wy + wh / 2, ww - 8, 17, c.freq, 0.02, { color: c.waveColor, lw: 1.9, alpha: 0.95 })
    if (c.playing) {
      const px = wx + 4 + (ww - 8) * c.prog
      ctx.strokeStyle = 'rgba(120,144,156,0.55)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, wy + 3)
      ctx.lineTo(px, wy + wh - 3)
      ctx.stroke()
      const yy = wy + wh / 2 - 17 * Math.sin(2 * Math.PI * c.freq * 0.02 * c.prog)
      ctx.beginPath()
      ctx.arc(px, yy, 3.4, 0, Math.PI * 2)
      ctx.fillStyle = c.waveColor
      ctx.fill()
      ctx.strokeStyle = '#FFFFFF'
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
    ctx.restore()
    /* 波形窗下的两个小标注 */
    lbl(ctx, `20 ms 内 ${c.cycles}`, wx + 2, wy + wh + 9, { fs: 7.6, color: '#607D8B', weight: 700 })
    lbl(ctx, c.waveWord, wx + ww - 2, wy + wh + 9, { fs: 7.8, color: c.waveColor, weight: 800, align: 'right' })

    /* 说明两行 */
    lbl(ctx, c.line1, c.x + CW / 2, TOP + 128, { fs: 10.2, weight: 800, color: c.waveColor, align: 'center' })
    lbl(ctx, c.line2, c.x + CW / 2, TOP + 146, { fs: 8.6, weight: 600, color: '#546E7A', align: 'center' })

    /* 音调尺 */
    const bx = c.x + 46
    const bw = CW - 92
    const by = TOP + 164
    lbl(ctx, '低', bx - 8, by + 5, { fs: 7.6, color: '#78909C', weight: 700, align: 'right' })
    lbl(ctx, '高', bx + bw + 8, by + 5, { fs: 7.6, color: '#78909C', weight: 700, align: 'left' })
    const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    bg.addColorStop(0, '#64B5F6')
    bg.addColorStop(0.5, '#81C784')
    bg.addColorStop(1, '#FF8A65')
    rr(ctx, bx, by + 1, bw, 8, 4)
    ctx.fillStyle = bg
    ctx.fill()
    const mx = bx + bw * c.barP
    ctx.beginPath()
    ctx.moveTo(mx, by - 4)
    ctx.lineTo(mx - 5, by - 11)
    ctx.lineTo(mx + 5, by - 11)
    ctx.closePath()
    ctx.fillStyle = c.waveColor
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.restore()
  })

  /* 底部两行 */
  lbl(ctx, '音调的高低由频率决定：频率越高，音调越高', 0, 94, { fs: 11.5, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '频率 f：物体 1 s 内振动的次数，单位赫兹（Hz）——220 Hz 表示每秒振动 220 次', 0, 116, { fs: 9.2, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ② 钢尺伸出桌边：10 cm vs 4 cm
 * ============================================================ */
/** 卡片内小钢尺：侧视（桌面在左、桌边在 de，伸出 Lpx，振动时摆动） */
function drawMiniRuler(ctx, c, { active, localT, amp = 7.5, fVis = 5, yBase }) {
  const de = c.x + 96 // 桌边 x
  const deskTop = yBase
  const Lpx = c.px
  /* 桌面块 */
  drawDeskBlock(ctx, c.x + 8, de, deskTop, deskTop + 40)
  /* 桌面上的钢尺段（被压块压住） */
  ctx.save()
  const metal = ctx.createLinearGradient(0, deskTop - 5, 0, deskTop)
  metal.addColorStop(0, '#E8EEF1')
  metal.addColorStop(0.5, '#AEB9C0')
  metal.addColorStop(1, '#6E7C86')
  ctx.fillStyle = metal
  ctx.fillRect(de - 72, deskTop - 5, 72, 5)
  ctx.strokeStyle = '#22303A'
  ctx.lineWidth = 1.2
  ctx.strokeRect(de - 72, deskTop - 5, 72, 5)
  ctx.restore()
  drawPressBlock(ctx, de - 46, deskTop - 5, 34, 15)

  /* 伸出段：静止 / 振动 */
  const thetaMax = amp / Lpx
  const omega = 2 * Math.PI * fVis
  const env = active ? 0.72 + 0.28 * Math.exp(-Math.max(0, localT) * 0.9) : 0
  const curA = active ? thetaMax * env * Math.sin(omega * localT) : 0
  const drawSeg = (ang, alpha) => {
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.translate(de, deskTop - 2.5)
    ctx.rotate(ang)
    const g2 = ctx.createLinearGradient(0, -2.5, 0, 2.5)
    g2.addColorStop(0, '#EDF2F5')
    g2.addColorStop(0.5, '#AEB9C0')
    g2.addColorStop(1, '#6E7C86')
    rr(ctx, 0, -2.6, Lpx, 5.2, 2)
    ctx.fillStyle = g2
    ctx.fill()
    ctx.strokeStyle = '#22303A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    /* 尖端红标记 */
    ctx.beginPath()
    ctx.arc(Lpx - 3, 0, 2.6, 0, Math.PI * 2)
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.restore()
  }
  if (active) {
    for (const k of [-1, -0.7, -0.4, 0.4, 0.7, 1]) drawSeg(curA * k, 0.16)
    drawSeg(curA, 1)
  } else {
    drawSeg(0, 1)
  }
  /* 伸出长度标注（放在悬空段下方，避免压住桌边竖线） */
  lbl(ctx, `L = ${c.L} cm`, de + 6, deskTop + 20, { fs: 8.4, color: c.color, weight: 800, align: 'left', font: MONO })
  /* 桌边小字 */
  lbl(ctx, '桌边', de - 8, deskTop + 31, { fs: 7, color: '#5D4037', weight: 700, align: 'right' })
}

function drawStep1(ctx, st) {
  const CW = 290
  const TOP = -138
  const CH = 184
  const cards = [
    {
      x: -300, L: 10, px: 60, freq: rulerFreqInt(10), color: C_BLUE,
      title: '伸出 10 cm（长）', badge: `音调低 · ${rulerFreqInt(10)} Hz`,
      badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      line1: `伸出长 → 振动慢 → ${rulerFreqInt(10)} Hz → 音调低`, line2: '拨动后尺子晃得慢，声音低沉',
      active: st.vibA, localT: st.localA, amp: 9, fVis: 4.6, dim: st.vibB,
    },
    {
      x: 10, L: 4, px: 24, freq: rulerFreqInt(4), color: C_ORANGE,
      title: '伸出 4 cm（短）', badge: `音调高 · ${rulerFreqInt(4)} Hz`,
      badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      line1: `伸出短 → 振动快 → ${rulerFreqInt(4)} Hz → 音调高`, line2: '拨动后尺子快速抖动，声音尖细',
      active: st.vibB, localT: st.localB, amp: 6.5, fVis: 13, dim: false,
    },
  ]
  const yBase = TOP + 84
  cards.forEach((c) => {
    ctx.save()
    ctx.globalAlpha = c.dim ? 0.55 : 1
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = c.active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = c.active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = c.active ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, c.title, c.x + 14, TOP + 16, { fs: 11.5, weight: 800, color: '#263238' })
    tagRight(ctx, c.x + CW - 10, TOP + 7, c.badge, {
      bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.2, h: 19, padX: 7,
    })

    drawMiniRuler(ctx, c, { active: c.active, localT: c.localT, amp: c.amp, fVis: c.fVis, yBase })

    /* 波形小窗（同一 20 ms 窗口） */
    const wx = c.x + 14
    const wy = TOP + 128
    const ww = CW - 28
    const wh = 34
    drawWaveBox(ctx, wx, wy, ww, wh, { dark: true })
    ctx.save()
    rr(ctx, wx + 1, wy + 1, ww - 2, wh - 2, 5)
    ctx.clip()
    /* 同一 20 ms 窗口，振幅相同（响度相近）——只改变频率 */
    drawWave(ctx, wx + 4, wy + wh / 2, ww - 8, 11, c.freq, 0.02, {
      color: c.color === C_BLUE ? '#4FC3F7' : '#FFB74D', lw: 1.9, glow: c.active,
    })
    ctx.restore()
    lbl(ctx, `20 ms 内 ${(c.freq * 0.02).toFixed(c.freq < 100 ? 1 : 1)} 个波`, wx + ww - 4, wy - 7, {
      fs: 7.6, color: '#607D8B', weight: 700, align: 'right',
    })

    lbl(ctx, c.line1, c.x + CW / 2, TOP + 170, { fs: 9.6, weight: 800, color: c.color, align: 'center' })
    ctx.restore()
  })

  /* 底部两行 */
  lbl(ctx, '拨动钢尺：伸出的长度越短，振动越快，频率越高，音调越高', 0, 94, { fs: 11.5, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '对照：伸出越长 → 振动越慢 → 频率越低 → 音调越低（两次拨动用力大小相近，只改伸出长度）', 0, 116, { fs: 9.0, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ③ 频率与周期：250 Hz vs 500 Hz
 * ============================================================ */
function drawStep2(ctx, st) {
  const CW = 290
  const TOP = -138
  const CH = 184
  const cards = [
    {
      x: -300, freq: 250, T: 0.004, title: '250 Hz：T = 4 ms', badge: '5 个全振动',
      color: '#4FC3F7', badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      line1: 'T = 1/f = 1/250 s = 0.004 s = 4 ms', line2: '20 ms 内 5 个全振动 · 1 s 振动 250 次',
      playing: st.playA, prog: st.progA,
    },
    {
      x: 10, freq: 500, T: 0.002, title: '500 Hz：T = 2 ms', badge: '10 个全振动',
      color: '#FFB74D', badgeBg: '#FFF3E0', badgeSt: '#FFB74D', badgeC: '#E65100',
      line1: 'T = 1/f = 1/500 s = 0.002 s = 2 ms', line2: '20 ms 内 10 个全振动 · 1 s 振动 500 次',
      playing: st.playB, prog: st.progB,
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
    const sy = TOP + 36
    const sw = CW - 28
    const sh = 82
    drawWaveBox(ctx, sx, sy, sw, sh, { dark: true })
    const ix = sx + 5
    const iw = sw - 10
    const iy = sy + sh / 2
    ctx.save()
    rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 5)
    ctx.clip()
    drawWave(ctx, ix, iy, iw, 24, c.freq, 0.02, { color: c.color, lw: 2, glow: true })
    /* 一个周期 T 的括号（第一个全振动） */
    const pxT = ix + (c.T / 0.02) * iw
    const by = sy + 21
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(ix, by - 4)
    ctx.lineTo(ix, by)
    ctx.lineTo(pxT, by)
    ctx.lineTo(pxT, by - 4)
    ctx.stroke()
    ctx.restore()
    /* 周期标注 */
    if (pxT - ix >= 24) {
      lbl(ctx, 'T', (ix + pxT) / 2, by - 8, { fs: 8.4, color: '#FFFFFF', weight: 800, align: 'center', font: MONO })
    } else {
      lbl(ctx, 'T 很短', ix, by - 8, { fs: 7.2, color: '#FFFFFF', weight: 800, align: 'left' })
    }
    if (c.playing) {
      const px = ix + iw * c.prog
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, sy + 4)
      ctx.lineTo(px, sy + sh - 4)
      ctx.stroke()
    }
    /* 屏幕内小字 */
    lbl(ctx, '0', sx + 4, sy + sh - 7, { fs: 6.6, color: 'rgba(200,230,201,0.75)', weight: 700, font: MONO })
    lbl(ctx, '20 ms', sx + sw - 4, sy + sh - 7, { fs: 6.6, color: 'rgba(200,230,201,0.75)', weight: 700, align: 'right', font: MONO })
    lbl(ctx, c.playing ? '正在播放…' : (st.time >= (c.x < 0 ? 0.35 : 2.75) ? '已播放' : '待播放'), sx + sw - 4, sy + 9, {
      fs: 6.8, color: c.playing ? '#FFD54F' : 'rgba(200,230,201,0.7)', weight: 800, align: 'right',
    })

    lbl(ctx, c.line1, c.x + CW / 2, TOP + 134, { fs: 9.8, weight: 800, color: '#1B3A2A', align: 'center', font: MONO })
    lbl(ctx, c.line2, c.x + CW / 2, TOP + 153, { fs: 8.5, weight: 600, color: '#546E7A', align: 'center' })
    lbl(ctx, c.freq === 250 ? '周期 4 ms → 频率低' : '周期 2 ms → 频率高', c.x + CW / 2, TOP + 171, {
      fs: 9.2, weight: 800, color: c.freq === 250 ? '#1565C0' : '#E65100', align: 'center',
    })
    ctx.restore()
  })

  /* 底部两行 */
  lbl(ctx, `频率 f 与周期 T 互为倒数：f = 1 / T（T 完成一次全振动的时间）`, 0, 94, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '周期越短 → 1 s 内振动次数越多 → 频率越高 → 音调越高（注意：4 ms = 0.004 s）', 0, 116, { fs: 9.0, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ④ 听觉范围：次声波 / 可听声 / 超声波
 * ============================================================ */
function drawEarIcon(ctx, cx, cy, color) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - 3, cy - 10)
  ctx.bezierCurveTo(cx + 10, cy - 12, cx + 11, cy + 2, cx + 2, cy + 5)
  ctx.bezierCurveTo(cx - 3, cy + 7, cx + 1, cy + 12, cx + 5, cy + 9)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(cx - 1, cy - 4)
  ctx.bezierCurveTo(cx + 4, cy - 5, cx + 4, cy + 1, cx + 1, cy + 2)
  ctx.stroke()
  ctx.restore()
}

function drawStep3(ctx, st) {
  const x = -300
  const TOP = -138
  const CW = 600
  const CH = 200
  const stage = st.stage
  const idx = stage === 'infra' ? 0 : stage === 'human' ? 1 : stage === 'ultra' ? 2 : -1

  ctx.save()
  rr(ctx, x, TOP, CW, CH, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = idx >= 0 ? ['#FFB74D', '#66BB6A', '#B39DDB'][idx] : '#CFD8DC'
  ctx.lineWidth = idx >= 0 ? 2 : 1.3
  ctx.stroke()

  lbl(ctx, `人耳听觉范围：${AUDIBLE_MIN} Hz ~ ${AUDIBLE_MAX} Hz`, x + 16, TOP + 18, { fs: 11.8, weight: 800, color: '#263238' })
  const badges = [
    { t: '次声波 · 听不到', bg: '#FFF3E0', st: '#FFB74D', c: '#E65100' },
    { t: '可听声 · 听得到', bg: '#E8F5E9', st: '#A5D6A7', c: '#1B5E20' },
    { t: '超声波 · 听不到', bg: '#EDE7F6', st: '#B39DDB', c: '#4527A0' },
  ]
  if (idx >= 0) {
    const b = badges[idx]
    tagRight(ctx, x + CW - 12, TOP + 8, b.t, { bg: b.bg, stroke: b.st, color: b.c, fs: 8.8, h: 20, padX: 8 })
  } else {
    tagRight(ctx, x + CW - 12, TOP + 8, '扫过全范围', { bg: '#F5F7FA', stroke: '#CFD8DC', color: '#607D8B', fs: 8.8, h: 20, padX: 8 })
  }

  /* 对数频率轴：1 Hz ~ 100 kHz */
  const bx0 = x + 34
  const bx1 = x + CW - 34
  const bw = bx1 - bx0
  const fMin = 1
  const fMax = 100000
  const fx = f => bx0 + (Math.log10(f / fMin) / Math.log10(fMax / fMin)) * bw
  const by = TOP + 62
  const bh = 18
  const xa = fx(AUDIBLE_MIN)
  const xb = fx(AUDIBLE_MAX)

  /* 三段底色 */
  rr(ctx, bx0, by - bh / 2, xa - bx0, bh, 5)
  ctx.fillStyle = '#FFE0B2'
  ctx.fill()
  ctx.fillStyle = '#C8E6C9'
  ctx.fillRect(xa, by - bh / 2, xb - xa, bh)
  rr(ctx, xb, by - bh / 2, bx1 - xb, bh, 5)
  ctx.fillStyle = '#D1C4E9'
  ctx.fill()
  /* 外框 */
  rr(ctx, bx0, by - bh / 2, bw, bh, 9)
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 段名 */
  lbl(ctx, '次声波', (bx0 + xa) / 2, by, { fs: 8.4, weight: 800, color: '#E65100', align: 'center' })
  lbl(ctx, `可听声 ${AUDIBLE_MIN} ~ ${AUDIBLE_MAX} Hz`, (xa + xb) / 2, by, { fs: 9.4, weight: 800, color: '#1B5E20', align: 'center' })
  lbl(ctx, '超声波', (xb + bx1) / 2, by, { fs: 8.4, weight: 800, color: '#4527A0', align: 'center' })
  /* 分界线 */
  for (const [xf, lab, col] of [[xa, '20 Hz', '#E65100'], [xb, '20000 Hz', '#4527A0']]) {
    ctx.save()
    ctx.setLineDash([4, 3])
    ctx.strokeStyle = col
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(xf, by - bh / 2 - 5)
    ctx.lineTo(xf, by + bh / 2 + 4)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, lab, xf, by + bh / 2 + 11, { fs: 7.4, weight: 800, color: col, align: 'center', font: MONO })
  }
  lbl(ctx, '1 Hz', bx0, by + bh / 2 + 11, { fs: 7.2, weight: 700, color: '#90A4AE', align: 'left', font: MONO })
  lbl(ctx, '100 kHz', bx1, by + bh / 2 + 11, { fs: 7.2, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  /* 十倍频小刻度 */
  for (const f of [10, 100, 1000, 10000]) {
    ctx.beginPath()
    ctx.moveTo(fx(f), by + bh / 2)
    ctx.lineTo(fx(f), by + bh / 2 + 3.5)
    ctx.strokeStyle = 'rgba(96,125,139,0.55)'
    ctx.lineWidth = 1
    ctx.stroke()
  }

  /* 三个实例卡 */
  const exs = [
    {
      f: 10, title: '地震、大象', sub: '10 Hz · 次声波',
      color: '#E65100', bg: '#FFF8EF', border: '#FFB74D', icon: 'quake',
    },
    {
      f: 1000, title: '人说话、钢琴', sub: '1000 Hz · 可听声',
      color: '#1B5E20', bg: '#F4FBF4', border: '#81C784', icon: 'ear',
    },
    {
      f: 30000, title: '蝙蝠、海豚', sub: '30000 Hz · 超声波',
      color: '#4527A0', bg: '#F7F4FD', border: '#B39DDB', icon: 'bat',
    },
  ]
  const ew = 184
  const eh = 54
  const ey = TOP + 102
  exs.forEach((e, i) => {
    const ex = x + 12 + i * (ew + 8)
    const on = idx === i
    const xf = fx(e.f)
    /* 从指针到卡片的连接虚线 */
    if (on) {
      ctx.save()
      ctx.setLineDash([3, 3])
      ctx.strokeStyle = e.border
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(xf, by + bh / 2 + 2)
      ctx.lineTo(Math.max(ex + 14, Math.min(ex + ew - 14, xf)), ey)
      ctx.stroke()
      ctx.restore()
    }
    rr(ctx, ex, ey, ew, eh, 8)
    ctx.fillStyle = on ? e.bg : '#FAFCFE'
    ctx.fill()
    ctx.strokeStyle = on ? e.border : '#DDE5ED'
    ctx.lineWidth = on ? 1.8 : 1.1
    ctx.stroke()
    /* 图标 */
    if (e.icon === 'quake') {
      ctx.strokeStyle = e.color
      ctx.lineWidth = 1.8
      ctx.lineJoin = 'round'
      ctx.beginPath()
      for (let k = 0; k <= 8; k++) {
        const px = ex + 12 + k * 3.2
        const py = ey + 27 - (k === 0 ? 0 : k % 2 === 0 ? -6 : 6) * (k === 4 ? 1.4 : 1)
        if (k === 0) ctx.moveTo(px, py)
        else ctx.lineTo(px, py)
      }
      ctx.stroke()
    } else if (e.icon === 'ear') {
      drawEarIcon(ctx, ex + 24, ey + 27, e.color)
    } else {
      /* 蝙蝠：身体 + 两翼 + 耳朵 */
      ctx.save()
      ctx.fillStyle = e.color
      ctx.beginPath()
      ctx.ellipse(ex + 24, ey + 28, 3.2, 5.4, 0, 0, Math.PI * 2)
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(ex + 21, ey + 27)
      ctx.quadraticCurveTo(ex + 10, ey + 16, ex + 8, ey + 30)
      ctx.quadraticCurveTo(ex + 14, ey + 27, ex + 21, ey + 30)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(ex + 27, ey + 27)
      ctx.quadraticCurveTo(ex + 38, ey + 16, ex + 40, ey + 30)
      ctx.quadraticCurveTo(ex + 34, ey + 27, ex + 27, ey + 30)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(ex + 21.5, ey + 23.5)
      ctx.lineTo(ex + 21, ey + 19.5)
      ctx.lineTo(ex + 23.5, ey + 22)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.moveTo(ex + 26.5, ey + 23.5)
      ctx.lineTo(ex + 27, ey + 19.5)
      ctx.lineTo(ex + 24.5, ey + 22)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }
    lbl(ctx, e.title, ex + 44, ey + 18, { fs: 9.4, weight: 800, color: on ? e.color : '#37474F' })
    lbl(ctx, e.sub, ex + 44, ey + 35, { fs: 7.8, weight: 700, color: on ? e.color : '#78909C', font: FONT })
  })

  /* 指针（红） */
  if (stage !== 'idle') {
    const px = fx(st.ptrF)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(px, by - bh / 2 - 3)
    ctx.lineTo(px - 5.5, by - bh / 2 - 14)
    ctx.lineTo(px + 5.5, by - bh / 2 - 14)
    ctx.closePath()
    ctx.fillStyle = '#E53935'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.strokeStyle = '#E53935'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(px, by - bh / 2 - 3)
    ctx.lineTo(px, by + bh / 2 + 2)
    ctx.stroke()
    ctx.restore()
    const khz = st.ptrF / 1000
    const fLabel = st.ptrF >= 1000 ? `${Number.isInteger(Math.round(khz * 10) / 10) ? khz.toFixed(0) : khz.toFixed(1)} kHz` : `${Math.round(st.ptrF)} Hz`
    lbl(ctx, `f = ${fLabel}`, px, by - bh / 2 - 21, {
      fs: 8.2, weight: 800, color: '#E53935', align: 'center', font: MONO,
    })
  }

  /* 卡内底部说明 */
  lbl(ctx, '次声波和超声波人耳都听不到（不发声）；蝙蝠、海豚靠超声波回声定位，声呐、超声清洗也利用超声波', x + CW / 2, TOP + 178, {
    fs: 8.6, color: '#607D8B', align: 'center', weight: 600,
  })
  ctx.restore()

  /* 底部两行 */
  lbl(ctx, '人耳听觉范围：20 Hz ~ 20000 Hz', 0, 92, { fs: 11.5, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '低于 20 Hz 的声波叫次声波，高于 20000 Hz 的叫超声波——人耳都听不到', 0, 114, { fs: 9.0, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  /* 柔和天空底 */
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#EEF5FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  /* 标题与步骤标签 */
  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('音调与频率 · 实验演示', -300, -177)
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

export default function SoundPitchScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {} })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createPitchTone()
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

  /* 离开场景时关闭 AudioContext */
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
      /* 先按设备像素清空整块画布，避免上一帧残留 */
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      /* 与画面同步的一次性音效（只在点过演示按钮 unlock 后发声） */
      const tone = toneRef.current
      if (tone && s.run && !st.done) {
        for (const ev of st.events) {
          if (s.t >= ev.t && !s.fired[ev.id]) {
            s.fired[ev.id] = true
            if (ev.kind === 'tone') tone.tone(ev.freq, ev.level || 0.8, { dur: ev.dur || 0.8 })
            else if (ev.kind === 'pluck') tone.pluck(ev.freq, ev.level || 0.8)
            else if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
          }
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.stage ?? ''}|${st.playA ? 1 : 0}${st.playB ? 1 : 0}${st.playedA ? 1 : 0}${st.playedB ? 1 : 0}|${st.vibA ? 1 : 0}${st.vibB ? 1 : 0}`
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
    '▶ 播放 220 Hz 与 880 Hz，听音调',
    '▶ 拨动钢尺：伸出 10 cm 与 4 cm',
    '▶ 播放 250 Hz 与 500 Hz，看周期',
    '▶ 扫一遍听觉范围：次声波→超声波',
  ]
  const PRIMARY_RUN = [
    '低音 220 Hz → 高音 880 Hz…',
    '长尺 10 cm → 短尺 4 cm…',
    '250 Hz（4 ms）→ 500 Hz（2 ms）…',
    '次声波 → 可听声 → 超声波…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['低音 220 Hz', st.playedA ? '4.4 个波 · 低频' : '待播放', st.playedA ? '#1565C0' : '#90A4AE'],
      ['高音 880 Hz', st.playedB ? '17.6 个波 · 高频' : '待播放', st.playedB ? '#E65100' : '#90A4AE'],
      ['结论', '频率↑ 音调↑', '#2E7D32'],
    ]
    : step === 1
      ? [
        ['伸出 10 cm', st.playedA ? '65 Hz · 音调低' : '待拨动', st.playedA ? '#1565C0' : '#90A4AE'],
        ['伸出 4 cm', st.playedB ? '408 Hz · 音调高' : '待拨动', st.playedB ? '#E65100' : '#90A4AE'],
        ['振动快慢', '越短越快', '#2E7D32'],
      ]
      : step === 2
        ? [
          ['250 Hz 周期', st.time >= S2.T_A ? '4 ms' : '—', '#1565C0'],
          ['500 Hz 周期', st.time >= S2.T_B ? '2 ms' : '—', '#E65100'],
          ['关系', 'f = 1/T', '#2E7D32'],
        ]
        : [
          ['次声波', '< 20 Hz', '#E65100'],
          ['可听声', '20 ~ 20000 Hz', '#2E7D32'],
          ['超声波', '> 20000 Hz', '#4527A0'],
        ]

  const footNote = step === 0
    ? '频率越高音调越高；波形越密频率越高'
    : step === 1
      ? '钢尺振动画面为慢放示意，播放的声音是真实频率'
      : step === 2
        ? 'f = 1/T：T 是完成一次全振动的时间，单位要化成秒（s）'
        : '次声波、超声波人耳听不到，演示中不发声'

  const title = '音调与频率'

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
        <NbSoundPitchLab key={labKey} />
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
                <div style={styles.panelTitle}>🎵 音调与频率</div>
                <div style={styles.panelSub}>音调由频率决定 · 钢尺实验 · 频率与周期 · 听觉范围</div>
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
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F7FAFD' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F7FAFD', touchAction: 'none' },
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
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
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