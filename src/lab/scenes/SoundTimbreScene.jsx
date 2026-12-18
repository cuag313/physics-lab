import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundTimbreLab from './NbSoundTimbreLab'
import { chip } from './brownianRig'
import {
  BASE_FREQ, SCOPE_WINDOW_S, TIMBRES, timbreOf, waveValue, spectrumColumns,
} from './soundTimbreModel'
import { createTimbreTone } from './timbreTone'

/**
 * SoundTimbreScene — 「音色与波形」（人教版八年级上册 第二章 第2节 声音的特性）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 听一听：音调（440 Hz）、响度（峰高相同）相同，音叉（正弦）/ 单簧管（近似方波）/ 小提琴（近似锯齿）音色不同
 *   ② 看波形：同一 20 ms 窗、同一 440 Hz、同一峰高 4 格，正弦/方波/三角/锯齿四种波形形状不同
 *   ③ 频谱看谐波：基音 440 Hz + 泛音（谐波）——正弦只有基频；方波/三角只有奇次（三角衰减快）；锯齿全部谐波
 *   ④ 音色由发声体决定：音叉（金属叉臂）/ 单簧管（簧片+空气柱）/ 小提琴（琴弦+共鸣箱）→ 材料、结构不同 → 音色不同 + 应用
 *
 * Tab2 自己动手：NbSoundTimbreLab（音色音源盒 + 示波器 + BNC 信号线，1 cm = 10 px）。
 * 物理口径统一在 soundTimbreModel.js；音效统一在 timbreTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const STEPS = [
  { short: '① 听声辨音色', name: '① 听一听：音调、响度都相同，能分辨出不同发声体吗？' },
  { short: '② 四种波形', name: '② 看波形：同一 440 Hz、同一峰高，四种波形形状有什么不同？' },
  { short: '③ 频谱看谐波', name: '③ 查原因：基音 + 泛音（谐波）——泛音组成不同，音色不同' },
  { short: '④ 音色的来源', name: '④ 音色由发声体的材料、结构决定（听声辨物的依据）' },
]

/** 四步演示脚本：times 为各段发声起始时刻（s），play 为每段发声时长（s），dur 为整步时长（s） */
const SEQ = [
  { ids: ['sine', 'square', 'sawtooth'], times: [0.35, 2.9, 5.45], play: 1.25, dur: 8.0 },
  { ids: ['sine', 'square', 'triangle', 'sawtooth'], times: [0.35, 1.95, 3.55, 5.15], play: 1.2, dur: 6.9 },
  { ids: ['sine', 'square', 'triangle', 'sawtooth'], times: [0.35, 2.25, 4.15, 6.05], play: 1.35, dur: 7.9 },
  { ids: ['sine', 'square', 'sawtooth'], times: [0.35, 1.85, 3.35], play: 1.1, dur: 5.2 },
]
const DUR = SEQ.map(s => s.dur)

const STEP_GUIDE = {
  0: [
    '听第一段（1 号）：音叉发出的 440 Hz 纯音——只有基频，波形是圆滑的正弦曲线，音色最纯净。',
    '听第二段（2 号）：单簧管吹出的同一音高 440 Hz（电子合成近似方波）——平顶陡跳，带鼻音、空洞。',
    '听第三段（3 号）：小提琴拉出的同一音高 440 Hz（近似锯齿波）——斜坡缓升陡降，明亮、丰满。',
    '比一比：三段的音调相同（都是 440 Hz）、响度相同（示波器峰高相同），为什么闭着眼也能听出是谁？',
    '结论：不同发声体发出的声音各有特色，这就是音色——辨别不同发声体的依据。',
  ],
  1: [
    '看四种波形：正弦波（音叉）、方波（单簧管近似）、三角波（长笛近似）、锯齿波（小提琴近似），在同一个 20 ms 窗口里依次显示。',
    '数一数疏密：四种波形在 20 ms 内都是 8.8 个波（周期 T = 1/440 s ≈ 2.27 ms）——频率相同，音调相同。',
    '比一比高低：四种波形的波峰都一样高（示波器峰高 4 格，振幅相同）——响度相同（已作等响度均衡）。',
    '看形状：正弦圆滑起伏；方波平顶陡跳；三角波尖峰斜坡；锯齿波缓升陡降——只有形状不同。',
    '结论：音调、响度相同时，波形形状不同，音色就不同。',
  ],
  2: [
    '把复杂波形“拆开”看：任何乐音都由基音（440 Hz）和若干泛音（谐波）叠加而成，泛音频率是基频的整数倍 440×n Hz。',
    '正弦波（音叉）：只有 440 Hz 一根谱线，没有泛音——最纯净。',
    '方波与三角波：只有奇次谐波（3、5、7 倍频）；方波按 1/3、1/5… 衰减较慢，三角波按 1/9、1/25… 衰减很快，所以三角波更柔和。',
    '锯齿波：1~6 次谐波都有（1、1/2、1/3…），高次谐波丰富——音色明亮、丰满。',
    '结论：泛音（谐波）的个数和强弱不同 → 叠加出的波形形状不同 → 音色不同。',
  ],
  3: [
    '音叉：实心金属叉臂振动，结构简单，只发 440 Hz 基频——波形接近正弦波，音色纯净。',
    '单簧管：簧片 + 管内空气柱振动，奇次谐波突出——波形接近方波，音色空洞、带鼻音。',
    '小提琴：琴弦振动 + 共鸣箱放大，谐波丰富——波形接近锯齿波，音色明亮、丰满。',
    '想一想：把琴弦换粗、把管长改变，发声体的结构变了，泛音组成就会变——音色由发声体的材料、结构决定。',
    '应用：听声辨人、闭眼辨乐器、敲西瓜/拍瓷器挑好坏、听诊和机器检修都是利用音色。',
  ],
}

const STEP_NOTES = {
  0: [
    '控制变量：三种声音的基频都是 440 Hz（音调相同），示波器上峰高相同（振幅相同 → 响度大致相同，已作等响度均衡）。',
    '真实的单簧管、小提琴频谱更复杂且随音区变化；本演示用电子音色发生器模拟（方波 / 锯齿波），方便对比观察。',
    '发声电平受设备喇叭和音量影响，请把设备音量调到适中；不同人耳对高低音的敏感度不同，听感会有差异。',
    '区分声音的三个特性：音调看频率（疏密）、响度看振幅（高低 / 能量）、音色看波形形状（谐波结构）。',
  ],
  1: [
    '控制变量：四屏使用同一 20 ms 时间窗、同一 440 Hz、同一峰高（4 格），只改变波形的种类。',
    '示波器显示的是峰值归一化的理想波形；方波、锯齿波的跳变沿很陡，真实示波器上会被带宽平滑成略圆的拐角。',
    '发声时按各波形的有效值做了等响度均衡（正弦 0.707、方波 1、三角 / 锯齿 0.577 倍峰值 → 统一有效值），让响度尽量相同。',
    '易错：不能只看“波形高”就说音调高——音调看疏密，响度看峰高 / 能量，音色看形状。',
  ],
  2: [
    '谐波（泛音）属拓展内容：初中阶段只要认识到“波形形状不同 → 音色不同”，学有余力可了解谐波。',
    '谱柱高度是各次谐波相对基音的幅度（理想值）：方波 1、1/3、1/5…；三角波 1、1/9、1/25…；锯齿波 1、1/2、1/3…。',
    '本图为理想波形的理论频谱（画到 6 次谐波），实际发声体还有更多更高次谐波，幅度受测量方式影响。',
    '频率是 440 Hz 的整数倍（880、1320、1760… Hz），它们不改变音调，只改变音色。',
  ],
  3: [
    '声音的三个特性：音调由频率决定，响度由振幅决定，音色由发声体的材料、结构决定。',
    '同一件乐器演奏不同音高时，各次谐波的频率会跟着变，但泛音的相对强弱格局相对稳定，所以仍能听出是同一件乐器。',
    '本演示用合成波形近似三种发声体，便于观察；真实乐器的波形更复杂，还会随时间变化。',
    '发声体可以是固体（琴弦、金属叉臂）、气体（空气柱）等，材料与结构不同，发出的声音各具特色。',
  ],
}

const CONCLUSION = {
  0: '音调相同（都是 440 Hz）、响度相同（峰高相同）时，音叉、单簧管、小提琴发出的声音听起来仍不一样——不同发声体发出的声音各有特色，这就是音色，它是辨别不同发声体的重要依据。',
  1: '在示波器上，同一 20 ms 窗内四种波形的疏密相同（440 Hz → 音调相同）、峰高相同（振幅相同 → 响度相同），只有形状不同（正弦圆滑、方波平顶陡跳、三角尖峰斜坡、锯齿缓升陡降）。波形形状不同 → 音色不同。',
  2: '复杂波形可看作基音（440 Hz）与若干泛音（谐波，频率为 440 Hz 的整数倍）叠加而成：正弦波只有基频；方波、三角波只有奇次谐波（三角波衰减更快）；锯齿波含全部谐波。泛音的组成和强弱不同 → 波形形状不同 → 音色不同。',
  3: '音色由发声体的材料、结构决定：材料、结构不同，振动时产生的泛音组成不同，波形形状不同，音色就不同。音色与音调（由频率决定）、响度（由振幅决定）一起构成声音的三个特性；人们利用音色听声辨人、辨别乐器、敲击挑物。',
}

const LESSON = {
  purpose: '同样的音调（440 Hz）和响度，为什么能听出是音叉、单簧管还是小提琴？音色跟波形的什么特征有关？音色由什么决定？',
  principle: '不同发声体发出的声音各有特色，称为音色，是辨别发声体的依据。用示波器把声音变成波形：音调由频率决定（波形疏密），响度由振幅决定（波峰高低和能量），音色由波形的形状决定。复杂波形可分解为基音（基频 f₁）和若干泛音（谐波，频率为 n·f₁）：正弦波只有基频；方波只含奇次谐波（幅度 1、1/3、1/5…）；三角波只含奇次谐波且快速减弱（1、1/9、1/25…）；锯齿波含全部谐波（1、1/2、1/3…）。泛音的组成与强弱不同，波形形状就不同，音色也不同。音色由发声体的材料、结构决定。',
  apparatus: '演示：440 Hz 电子音色发生器（正弦 / 方波 / 三角 / 锯齿）、示波器（20 ms 窗，峰高 4 格）、频谱柱状图；动手：音色音源盒（16×11 cm，4 个音色键，内置小喇叭）、数字示波器（30×19 cm，时基 2 ms/格）、BNC 信号线。',
}

const HANDS_ON = {
  task: '点右侧橙色「▶」按钮（或直接点画布上亮着的虚线框），按顺序装好「音色音源盒 → 示波器 → 信号线（BNC）」，然后：① 点音源盒上的 4 个音色键（或右侧按钮）：正弦波（音叉）、方波（单簧管）、三角波（长笛）、锯齿波（小提琴），听一听音色，看示波器上的波形；② 观察并记录：每种音色的波形形状、谐波组成（只有基频 / 奇次 / 全部）和音色特点；③ 比一比：四种音色的频率（疏密）、峰高（振幅）相同吗？什么不同？④ 想一想：为什么同一个 440 Hz、同样响度，听起来却不一样？',
  apparatus: '音色音源盒（电子音色发生器，16×11 cm，正面 4 个带指示灯的按键：正弦波 / 方波 / 三角波 / 锯齿波，内置小喇叭，固定 440 Hz、响度已均衡）、数字示波器（30×19 cm，屏 20.4×11.8 cm，时基 2 ms/格、满屏 20 ms，纵向峰高 4 格，CH1 BNC 输入）、BNC 同轴信号线（音源盒 OUT → 示波器 CH1）。画布内 1 cm = 10 px：音源盒 160×110 px、示波器 300×190 px、屏 204×118 px，全程 1:1。',
  tips: '按顺序装配（顺序不对会提示：先音源盒 → 示波器 → 信号线）。信号线接好后才会有波形和声音。点画布上音源盒的音色键（或右侧的 4 个音色按钮）即可发声并显示波形，同时自动记录一行；试过 4 种音色后出现结论。四种音色都发 440 Hz、示波器峰高都是 4 格（音调、响度相同），只是示波器上的波形形状（圆滑 / 平顶陡跳 / 尖峰斜坡 / 缓升陡降）与谐波组成不同 → 音色不同。发声已按各波形有效值做等响度均衡，但手机喇叭音色本身有失真，听感会有差异；请把音量调到适中。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
function demoState(step, t, run) {
  const sc = SEQ[step]
  const dur = sc.dur
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const seq = sc.ids.map((id, i) => {
    const t0 = sc.times[i]
    return {
      id,
      playing: tt >= t0 && tt < t0 + sc.play,
      prog: clamp01((tt - t0) / (sc.play - 0.1)),
      played: tt >= t0,
      startT: t0,
    }
  })
  const events = run
    ? sc.ids.map((id, i) => ({ id: `p${step}-${i}`, t: sc.times[i], kind: 'play', timbre: id, dur: sc.play }))
    : []
  return { step, time: tt, done, running, u: clamp01(tt / dur), seq, events }
}

function summaryText(step, st) {
  const q = st.seq
  const playingIdx = q.findIndex(x => x.playing)
  const playedCount = q.filter(x => x.played).length
  if (step === 0) {
    if (playingIdx === 0) return '正在发声：1 号 音叉——纯音（正弦波），只有基频 440 Hz，最纯净…'
    if (playingIdx === 1) return '正在发声：2 号 单簧管（近似方波）——奇次谐波突出，空洞、带鼻音…'
    if (playingIdx === 2) return '正在发声：3 号 小提琴（近似锯齿波）——谐波丰富，明亮、丰满…'
    if (playedCount === 0) return '听一听：三组声音音调（440 Hz）、响度都相同，为什么能分辨出是哪种乐器？'
    if (playedCount === 3) return '音调相同、响度相同，发声体不同 → 音色不同（音色是辨别发声体的依据）'
    return '1 号 音叉：纯净；接着听 2 号 单簧管（空洞）、3 号 小提琴（明亮）——比一比音色有什么不同'
  }
  if (step === 1) {
    if (playingIdx >= 0) {
      const t = timbreOf(q[playingIdx].id)
      return `正在发声：${t.wave}（${t.source}）—— ${t.shapeLong}`
    }
    if (playedCount === 0) return '同一示波器、同一 20 ms 窗：依次看正弦、方波、三角、锯齿——高低、疏密一样吗？'
    if (playedCount === 4) return '疏密相同（440 Hz → 音调相同）· 峰高相同（振幅相同 → 响度相同）· 形状不同 → 音色不同'
    return `已看 ${playedCount} 种波形：疏密、峰高都一样，只有形状不同……继续看下一种`
  }
  if (step === 2) {
    if (playingIdx >= 0) {
      const t = timbreOf(q[playingIdx].id)
      return `正在发声：${t.wave}（${t.source}）—— ${t.harmonicsLong}`
    }
    if (playedCount === 0) return '把声音“拆开”看：基音 440 Hz + 泛音（谐波）——四种音色的谐波组成一样吗？'
    if (playedCount === 4) return '泛音（谐波）的个数和强弱不同 → 波形形状不同 → 音色不同（基音 440 Hz 决定音调）'
    return `已看 ${playedCount} 种音色的频谱：基音都是 440 Hz，泛音的组成和强弱不同……继续看下一种`
  }
  if (playingIdx >= 0) {
    const t = timbreOf(q[playingIdx].id)
    return `正在发声：${t.wave}（${t.sourceLong}）—— ${t.timbreWord}`
  }
  if (playedCount === 0) return '揭秘：音叉、单簧管、小提琴的发声体结构不同 → 波形不同 → 音色不同'
  if (playedCount === 3) return '音色由发声体的材料、结构决定：听声辨人、辨乐器、挑西瓜都靠音色'
  return '发声体不同，材料和结构不同 → 泛音组成不同 → 波形形状不同 → 音色不同'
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
  ctx.fillText(text, x + padX, y + h / 2 + 0.6)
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

/** 深色波形窗 */
function drawWaveBox(ctx, x, y, w, h) {
  ctx.save()
  rr(ctx, x, y, w, h, 6)
  ctx.fillStyle = '#0B1A14'
  ctx.fill()
  ctx.strokeStyle = 'rgba(110,220,160,0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.strokeStyle = 'rgba(110,220,160,0.14)'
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

/** 示波器屏（Tab1 用）：网格 cols × rows + 中线，返回内区 {ix, iw, iy} */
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

/**
 * 在 [x, x+w] × [y-amp, y+amp] 内按满屏时间窗画某种音色的波形
 * （方波 / 锯齿波的跳变沿由相邻采样点连线形成近竖直线）
 */
function drawTimbreWave(ctx, id, x, y, w, amp, {
  color = '#7CFFB2', lw = 1.8, glow = false, alpha = 1, freq = BASE_FREQ, windowS = SCOPE_WINDOW_S,
} = {}) {
  if (w <= 0) return
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (glow) {
    ctx.shadowColor = color
    ctx.shadowBlur = 7
  }
  ctx.beginPath()
  const steps = Math.max(2, Math.ceil(w))
  for (let i = 0; i <= steps; i++) {
    const u = i / steps
    const px = x + w * u
    const yy = y - amp * waveValue(id, u * freq * windowS)
    if (i === 0) ctx.moveTo(px, yy)
    else ctx.lineTo(px, yy)
  }
  ctx.stroke()
  ctx.restore()
}

/** 声波小弧线（发声时跳动） */
function drawSoundArcs(ctx, cx, cy, color, time, active, { dir = 1, n = 3, r0 = 5, step = 5 } = {}) {
  ctx.save()
  const k = active ? 0.6 + 0.4 * Math.abs(Math.sin(time * 13)) : 0.35
  for (let i = 0; i < n; i++) {
    const r = r0 + i * step + (active ? 1.2 * Math.abs(Math.sin(time * 9 - i * 0.7)) : 0)
    ctx.beginPath()
    if (dir > 0) ctx.arc(cx, cy, r, -0.55, 0.55)
    else ctx.arc(cx, cy, r, Math.PI - 0.55, Math.PI + 0.55)
    ctx.strokeStyle = color
    ctx.lineWidth = active ? 2 : 1.4
    ctx.globalAlpha = (0.9 - i * 0.22) * k
    ctx.stroke()
  }
  ctx.restore()
}

/* ---------- 手绘小乐器：音叉 / 单簧管 / 小提琴 ---------- */
function drawForkIcon(ctx, cx, cy, s = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(s, s)
  /* 叉柄 */
  const sg = ctx.createLinearGradient(-3, 0, 3, 0)
  sg.addColorStop(0, '#8E9BA5')
  sg.addColorStop(0.5, '#E4EAEE')
  sg.addColorStop(1, '#73818B')
  ctx.fillStyle = sg
  rr(ctx, -2.6, 7, 5.2, 23, 2)
  ctx.fill()
  ctx.strokeStyle = '#3C4A54'
  ctx.lineWidth = 1
  ctx.stroke()
  /* U 形叉臂（先深色描边再银色填充） */
  const g = ctx.createLinearGradient(-13, -30, 13, 10)
  g.addColorStop(0, '#F2F6F8')
  g.addColorStop(0.45, '#BFCBD2')
  g.addColorStop(1, '#7E8D97')
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const pass of [0, 1]) {
    ctx.beginPath()
    ctx.moveTo(-11, -30)
    ctx.lineTo(-11, -2)
    ctx.arc(0, -2, 11, Math.PI, 0, true)
    ctx.lineTo(11, -30)
    if (pass === 0) {
      ctx.strokeStyle = 'rgba(40,56,68,0.75)'
      ctx.lineWidth = 7.4
    } else {
      ctx.strokeStyle = g
      ctx.lineWidth = 5.2
    }
    ctx.stroke()
  }
  /* 高光细线 */
  ctx.beginPath()
  ctx.moveTo(-12.5, -27)
  ctx.lineTo(-12.5, -6)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()
}

function drawClarinetIcon(ctx, cx, cy, s = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(s, s)

  const metal = () => {
    const g = ctx.createLinearGradient(-4.4, 0, 4.4, 0)
    g.addColorStop(0, '#F4F7F9')
    g.addColorStop(0.45, '#C2CBD2')
    g.addColorStop(1, '#7C8893')
    return g
  }

  /* ---- 管身（上节 + 下节，一体微锥形） ---- */
  ctx.beginPath()
  ctx.moveTo(-3.5, -24.5)
  ctx.lineTo(3.5, -24.5)
  ctx.lineTo(3.9, 1)
  ctx.lineTo(4.2, 30)
  ctx.lineTo(-4.2, 30)
  ctx.lineTo(-3.9, 1)
  ctx.closePath()
  const bodyG = ctx.createLinearGradient(-4.2, 0, 4.2, 0)
  bodyG.addColorStop(0, '#3C3E47')
  bodyG.addColorStop(0.2, '#22232A')
  bodyG.addColorStop(0.5, '#111216')
  bodyG.addColorStop(0.82, '#050507')
  bodyG.addColorStop(1, '#2E3038')
  ctx.fillStyle = bodyG
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.8
  ctx.stroke()

  /* ---- 喇叭口 ---- */
  ctx.beginPath()
  ctx.moveTo(-4.2, 29.4)
  ctx.bezierCurveTo(-5.2, 34.2, -7.6, 38.4, -10.6, 41.2)
  ctx.lineTo(10.6, 41.2)
  ctx.bezierCurveTo(7.6, 38.4, 5.2, 34.2, 4.2, 29.4)
  ctx.closePath()
  const bellG = ctx.createLinearGradient(-10.6, 0, 10.6, 0)
  bellG.addColorStop(0, '#4A4D58')
  bellG.addColorStop(0.2, '#26272E')
  bellG.addColorStop(0.55, '#0C0D10')
  bellG.addColorStop(0.85, '#020203')
  bellG.addColorStop(1, '#363841')
  ctx.fillStyle = bellG
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.85
  ctx.stroke()
  /* 喇叭口口沿（椭圆环）与暗色内腔 */
  ctx.beginPath()
  ctx.ellipse(0, 41.2, 10.6, 2.8, 0, 0, Math.PI * 2)
  const rimG = ctx.createLinearGradient(-10.6, 0, 10.6, 0)
  rimG.addColorStop(0, '#7C808C')
  rimG.addColorStop(0.3, '#2E3037')
  rimG.addColorStop(0.72, '#101114')
  rimG.addColorStop(1, '#565965')
  ctx.fillStyle = rimG
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.8
  ctx.stroke()
  ctx.beginPath()
  ctx.ellipse(0, 41.4, 8.1, 1.7, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#030304'
  ctx.fill()

  /* ---- 笛头（吹嘴）---- */
  ctx.beginPath()
  ctx.moveTo(-1.6, -42.4)
  ctx.quadraticCurveTo(0.4, -43.2, 2.0, -41.8)
  ctx.lineTo(3.5, -34.6)
  ctx.lineTo(-3.5, -34.6)
  ctx.quadraticCurveTo(-3.2, -39.4, -1.6, -42.4)
  ctx.closePath()
  const mpG = ctx.createLinearGradient(-3.5, 0, 3.5, 0)
  mpG.addColorStop(0, '#3A3C44')
  mpG.addColorStop(0.4, '#1A1B20')
  mpG.addColorStop(1, '#060607')
  ctx.fillStyle = mpG
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.75
  ctx.stroke()
  /* 笛头斜面上一道略亮的簧片 */
  ctx.beginPath()
  ctx.moveTo(-1.2, -41.6)
  ctx.quadraticCurveTo(-2.6, -38.6, -2.9, -35.6)
  ctx.strokeStyle = 'rgba(135,110,86,0.9)'
  ctx.lineWidth = 0.9
  ctx.lineCap = 'round'
  ctx.stroke()
  /* 银色卡箍 */
  ctx.fillStyle = metal()
  rr(ctx, -3.9, -37.6, 7.5, 1.7, 0.7)
  ctx.fill()
  ctx.strokeStyle = '#3D4650'
  ctx.lineWidth = 0.4
  ctx.stroke()

  /* ---- 调音管（桶状节）---- */
  rr(ctx, -4.3, -34.6, 8.6, 9.2, 1.2)
  const barG = ctx.createLinearGradient(-4.3, 0, 4.3, 0)
  barG.addColorStop(0, '#3F414A')
  barG.addColorStop(0.25, '#22232A')
  barG.addColorStop(0.6, '#0E0F12')
  barG.addColorStop(1, '#2F3139')
  ctx.fillStyle = barG
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.75
  ctx.stroke()

  /* 各节之间的银色接环 */
  const ring = y => {
    ctx.fillStyle = metal()
    rr(ctx, -4.4, y, 8.8, 1.5, 0.6)
    ctx.fill()
    ctx.strokeStyle = '#3D4650'
    ctx.lineWidth = 0.35
    ctx.stroke()
  }
  ring(-34.8)
  ring(-26.2)
  ring(0.4)

  /* ---- 管身高光 ---- */
  const hl = ctx.createLinearGradient(0, -25, 0, 40)
  hl.addColorStop(0, 'rgba(255,255,255,0)')
  hl.addColorStop(0.15, 'rgba(255,255,255,0.26)')
  hl.addColorStop(0.85, 'rgba(255,255,255,0.12)')
  hl.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.strokeStyle = hl
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.moveTo(-1.9, -24)
  ctx.lineTo(-2.1, 40)
  ctx.stroke()

  /* ---- 银色按键与连杆 ---- */
  const rod = (x, y0, y1) => {
    ctx.strokeStyle = '#5E6871'
    ctx.lineWidth = 1.9
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1)
    ctx.stroke()
    ctx.strokeStyle = '#D6DDE3'
    ctx.lineWidth = 1.0
    ctx.beginPath()
    ctx.moveTo(x, y0)
    ctx.lineTo(x, y1)
    ctx.stroke()
  }
  rod(5.4, -22.5, 26)
  rod(6.2, -14, 20)
  rod(-5.2, -21, 4)

  const keyDisc = (x, y, r) => {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 0.3, x, y, r)
    g.addColorStop(0, '#FFFFFF')
    g.addColorStop(0.55, '#C9D2D9')
    g.addColorStop(1, '#7E8A95')
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = '#333D46'
    ctx.lineWidth = 0.55
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x, y, r * 0.32, 0, Math.PI * 2)
    ctx.fillStyle = '#20262C'
    ctx.fill()
  }
  /* 右侧杆上的圆形键盖 */
  for (const yy of [-21.5, -15.2, -8.8, -2.4, 4.0, 10.4, 16.8]) keyDisc(5.7, yy, 2.35)
  /* 左侧三枚颤音键 */
  for (const yy of [-19.6, -13.2, -6.8]) keyDisc(-5.4, yy, 2.0)
  /* 左手小指侧的低音键（下节） */
  keyDisc(-5.5, 8.4, 2.1)
  keyDisc(-5.5, 15.2, 2.1)
  /* 右上方的泛音键（斜出的小杠杆） */
  ctx.strokeStyle = '#CED6DC'
  ctx.lineWidth = 1.3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(3.0, -24.6)
  ctx.lineTo(6.6, -28.8)
  ctx.stroke()
  keyDisc(6.9, -29.2, 1.7)

  ctx.restore()
}

function drawViolinIcon(ctx, cx, cy, s = 1) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(s, s)

  /* 琴身轮廓（上小下大的葫芦形，腰部带两个琴角） */
  const bodyPath = () => {
    ctx.beginPath()
    ctx.moveTo(0, -14)
    ctx.bezierCurveTo(5.5, -14, 11.4, -12.4, 11.8, -8)
    ctx.bezierCurveTo(12.0, -5.6, 10.2, -4.6, 9.0, -3.3)
    ctx.lineTo(10.5, -2.3)
    ctx.bezierCurveTo(8.4, -1.4, 7.7, 0.4, 8.2, 1.0)
    ctx.lineTo(9.8, 2.3)
    ctx.bezierCurveTo(13.0, 4.2, 15.8, 8.6, 15.8, 14.5)
    ctx.bezierCurveTo(15.8, 22.6, 10.4, 30, 0, 30)
    ctx.bezierCurveTo(-10.4, 30, -15.8, 22.6, -15.8, 14.5)
    ctx.bezierCurveTo(-15.8, 8.6, -13.0, 4.2, -9.8, 2.3)
    ctx.lineTo(-8.2, 1.0)
    ctx.bezierCurveTo(-7.7, 0.4, -8.4, -1.4, -10.5, -2.3)
    ctx.lineTo(-9.0, -3.3)
    ctx.bezierCurveTo(-10.2, -4.6, -12.0, -5.6, -11.8, -8)
    ctx.bezierCurveTo(-11.4, -12.4, -5.5, -14, 0, -14)
    ctx.closePath()
  }

  /* 琴身（木色清漆渐变） */
  bodyPath()
  const vg = ctx.createLinearGradient(-14, -12, 10, 28)
  vg.addColorStop(0, '#E9AE64')
  vg.addColorStop(0.3, '#CC8439')
  vg.addColorStop(0.62, '#A25A22')
  vg.addColorStop(1, '#6A3711')
  ctx.fillStyle = vg
  ctx.fill()
  ctx.strokeStyle = '#3B1E0B'
  ctx.lineWidth = 1.05
  ctx.stroke()

  ctx.save()
  bodyPath()
  ctx.clip()
  /* 面板高光 */
  const sh = ctx.createRadialGradient(-4, 4, 1, -3, 8, 26)
  sh.addColorStop(0, 'rgba(255,236,196,0.42)')
  sh.addColorStop(0.5, 'rgba(255,220,170,0.14)')
  sh.addColorStop(1, 'rgba(255,220,170,0)')
  ctx.fillStyle = sh
  ctx.fillRect(-20, -16, 40, 50)
  /* 内圈饰缘 */
  ctx.save()
  ctx.translate(0, 8)
  ctx.scale(0.9, 0.92)
  ctx.translate(0, -8)
  bodyPath()
  ctx.restore()
  ctx.strokeStyle = 'rgba(52,24,8,0.55)'
  ctx.lineWidth = 1.1
  ctx.stroke()
  ctx.restore()

  /* f 孔 × 2（上小圆 eye + 弯曲音孔 + 下大圆 eye） */
  for (const sgn of [-1, 1]) {
    ctx.save()
    ctx.fillStyle = '#2A1307'
    ctx.strokeStyle = '#2A1307'
    ctx.beginPath()
    ctx.arc(sgn * 5.7, 3.3, 1.15, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(sgn * 5.7, 3.6)
    ctx.bezierCurveTo(sgn * 5.0, 5.6, sgn * 6.7, 6.6, sgn * 6.5, 8.8)
    ctx.bezierCurveTo(sgn * 6.3, 10.6, sgn * 6.9, 11.4, sgn * 7.2, 11.8)
    ctx.lineWidth = 1.3
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(sgn * 7.2, 12.3, 1.35, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(sgn * 5.0, 2.6)
    ctx.lineTo(sgn * 4.1, 2.0)
    ctx.lineTo(sgn * 4.9, 3.3)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  /* 腮托（左下，乌木色） */
  ctx.beginPath()
  ctx.moveTo(-13.6, 18.4)
  ctx.bezierCurveTo(-7.2, 15.6, -2.0, 18.6, -2.3, 25.6)
  ctx.bezierCurveTo(-8.2, 28.6, -14.6, 25.6, -15.0, 21.4)
  ctx.closePath()
  const cg = ctx.createLinearGradient(-15, 16, -3, 28)
  cg.addColorStop(0, '#3A2B22')
  cg.addColorStop(0.5, '#1D1511')
  cg.addColorStop(1, '#0C0806')
  ctx.fillStyle = cg
  ctx.fill()
  ctx.strokeStyle = '#050302'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 0.8
  ctx.beginPath()
  ctx.moveTo(-12.4, 20.2)
  ctx.quadraticCurveTo(-8, 18.2, -4.4, 20.4)
  ctx.stroke()

  /* 系弦板（乌木） */
  ctx.beginPath()
  ctx.moveTo(-3.8, 12.8)
  ctx.lineTo(3.8, 12.8)
  ctx.lineTo(2.2, 24.2)
  ctx.quadraticCurveTo(0, 26.4, -2.2, 24.2)
  ctx.closePath()
  const tg = ctx.createLinearGradient(0, 12.8, 0, 26)
  tg.addColorStop(0, '#32271F')
  tg.addColorStop(1, '#120D0A')
  ctx.fillStyle = tg
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.6
  ctx.stroke()
  ctx.fillStyle = '#C9A227'
  for (const xx of [-2.5, -0.85, 0.85, 2.5]) {
    ctx.beginPath()
    ctx.arc(xx, 15.4, 0.52, 0, Math.PI * 2)
    ctx.fill()
  }

  /* 琴马（浅色枫木，小桥形） */
  ctx.beginPath()
  ctx.moveTo(-4.7, 11.2)
  ctx.lineTo(-3.4, 8.2)
  ctx.quadraticCurveTo(0, 7.2, 3.4, 8.2)
  ctx.lineTo(4.7, 11.2)
  ctx.lineTo(3.2, 11.2)
  ctx.lineTo(2.2, 9.5)
  ctx.lineTo(-2.2, 9.5)
  ctx.lineTo(-3.2, 11.2)
  ctx.closePath()
  ctx.fillStyle = '#F3DCA8'
  ctx.fill()
  ctx.strokeStyle = '#8B6A34'
  ctx.lineWidth = 0.55
  ctx.stroke()

  /* 琴颈（棕色木） */
  ctx.beginPath()
  ctx.moveTo(-2.9, -33.5)
  ctx.lineTo(2.9, -33.5)
  ctx.lineTo(3.2, -12.5)
  ctx.lineTo(-3.2, -12.5)
  ctx.closePath()
  const ng = ctx.createLinearGradient(-3, 0, 3, 0)
  ng.addColorStop(0, '#8A5226')
  ng.addColorStop(0.5, '#6A3B18')
  ng.addColorStop(1, '#4A260E')
  ctx.fillStyle = ng
  ctx.fill()
  ctx.strokeStyle = '#2E1607'
  ctx.lineWidth = 0.7
  ctx.stroke()

  /* 指板（乌木，从弦枕延伸到琴身上部） */
  ctx.beginPath()
  ctx.moveTo(-2.5, -23.6)
  ctx.lineTo(2.5, -23.6)
  ctx.lineTo(4.9, 4.2)
  ctx.lineTo(-4.9, 4.2)
  ctx.closePath()
  const fgr = ctx.createLinearGradient(-4.9, 0, 4.9, 0)
  fgr.addColorStop(0, '#34302C')
  fgr.addColorStop(0.35, '#1B1815')
  fgr.addColorStop(1, '#080706')
  ctx.fillStyle = fgr
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.55
  ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.14)'
  ctx.lineWidth = 0.7
  ctx.beginPath()
  ctx.moveTo(-1.5, -22.5)
  ctx.lineTo(-2.6, 2.8)
  ctx.stroke()

  /* 弦枕（象牙色小横条） */
  ctx.strokeStyle = '#EFE0BC'
  ctx.lineWidth = 1.5
  ctx.lineCap = 'butt'
  ctx.beginPath()
  ctx.moveTo(-2.5, -23.6)
  ctx.lineTo(2.5, -23.6)
  ctx.stroke()

  /* 琴头：弦轴箱 */
  ctx.beginPath()
  ctx.moveTo(-3.1, -34.2)
  ctx.lineTo(3.1, -34.2)
  ctx.lineTo(2.6, -23.8)
  ctx.lineTo(-2.6, -23.8)
  ctx.closePath()
  const pg = ctx.createLinearGradient(-3.1, 0, 3.1, 0)
  pg.addColorStop(0, '#9A5C2A')
  pg.addColorStop(0.5, '#74411A')
  pg.addColorStop(1, '#4E2A10')
  ctx.fillStyle = pg
  ctx.fill()
  ctx.strokeStyle = '#2E1607'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.fillStyle = '#1F120A'
  rr(ctx, -0.85, -32.6, 1.7, 6.2, 0.8)
  ctx.fill()

  /* 4 个弦轴（乌木） */
  const peg = (y, dir) => {
    const x0 = dir * 2.6
    const x1 = dir * 9.2
    const g2 = ctx.createLinearGradient(0, y - 1.4, 0, y + 1.4)
    g2.addColorStop(0, '#3B2E26')
    g2.addColorStop(0.5, '#1B1410')
    g2.addColorStop(1, '#080605')
    rr(ctx, Math.min(x0, x1), y - 1.2, Math.abs(x1 - x0), 2.4, 1.0)
    ctx.fillStyle = g2
    ctx.fill()
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 0.5
    ctx.stroke()
    ctx.beginPath()
    ctx.ellipse(x1 + dir * 0.4, y, 1.9, 2.5, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#241B16'
    ctx.fill()
    ctx.strokeStyle = '#000'
    ctx.lineWidth = 0.5
    ctx.stroke()
  }
  peg(-31.2, -1)
  peg(-28.9, 1)
  peg(-26.5, -1)
  peg(-24.3, 1)

  /* 琴头涡卷（scroll） */
  const scx = 0
  const scy = -37.6
  const sg2 = ctx.createRadialGradient(scx - 1.6, scy - 1.8, 0.5, scx, scy, 5.0)
  sg2.addColorStop(0, '#C1783A')
  sg2.addColorStop(0.55, '#8A4E22')
  sg2.addColorStop(1, '#4E2A10')
  ctx.beginPath()
  ctx.arc(scx, scy, 4.6, 0, Math.PI * 2)
  ctx.fillStyle = sg2
  ctx.fill()
  ctx.strokeStyle = '#2E1607'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.beginPath()
  const turns = Math.PI * 2 * 1.55
  for (let a = 0; a <= turns; a += 0.12) {
    const r = 4.0 - (a / turns) * 3.2
    const ang = a + 0.5
    const px = scx + Math.cos(ang) * r
    const py = scy + Math.sin(ang) * r
    if (a === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.strokeStyle = '#35190A'
  ctx.lineWidth = 1.25
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(scx, scy, 3.3, Math.PI * 1.05, Math.PI * 1.55)
  ctx.strokeStyle = 'rgba(255,220,170,0.4)'
  ctx.lineWidth = 0.9
  ctx.stroke()

  /* 底部尾柱（小圆钮） */
  ctx.beginPath()
  ctx.arc(0, 28.3, 1.25, 0, Math.PI * 2)
  ctx.fillStyle = '#2A1C14'
  ctx.fill()
  ctx.strokeStyle = '#000'
  ctx.lineWidth = 0.5
  ctx.stroke()

  /* 4 根琴弦：弦枕 → 琴马 → 系弦板（左侧 G 弦最粗） */
  const strCol = [
    'rgba(244,240,224,0.95)', 'rgba(244,240,224,0.9)', 'rgba(244,240,224,0.88)', 'rgba(244,240,224,0.85)',
  ]
  const lws = [0.85, 0.7, 0.58, 0.46]
  const tops = [-2.0, -0.68, 0.68, 2.0]
  const brs = [-3.1, -1.05, 1.05, 3.1]
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = strCol[i]
    ctx.lineWidth = lws[i]
    ctx.beginPath()
    ctx.moveTo(tops[i], -23.4)
    ctx.lineTo(brs[i], 9.2)
    ctx.lineTo(brs[i] * 0.42, 14.6)
    ctx.stroke()
  }

  ctx.restore()
}

const ICON_FN = { sine: drawForkIcon, square: drawClarinetIcon, sawtooth: drawViolinIcon, triangle: drawClarinetIcon }

/* ============================================================
 * 步骤 ① 听一听：音叉 / 单簧管 / 小提琴（同一 440 Hz，响度相同）
 * ============================================================ */
function drawStep0(ctx, st) {
  const CW = 190
  const TOP = -138
  const CH = 184
  const xs = [-300, -95, 110]
  const defs = [
    {
      i: 0, id: 'sine', title: '1 号 · 音叉', sub: '（纯音）', badge: '正弦波 · 纯净',
      badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1', line1: '只有基频 440 Hz，没有泛音', line2: '波形：圆滑起伏 · 音色最纯净',
    },
    {
      i: 1, id: 'square', title: '2 号 · 单簧管', sub: '（近似）', badge: '方波 · 空洞',
      badgeBg: '#FFF8E1', badgeSt: '#FFD54F', badgeC: '#8A5A00', line1: '奇次谐波突出，带鼻音', line2: '波形：平顶陡跳 · 空洞、有鼻音',
    },
    {
      i: 2, id: 'sawtooth', title: '3 号 · 小提琴', sub: '（近似）', badge: '锯齿波 · 明亮',
      badgeBg: '#FFEBEE', badgeSt: '#FF8A80', badgeC: '#B71C1C', line1: '谐波丰富（1、2、3…次都有）', line2: '波形：缓升陡降 · 明亮、丰满',
    },
  ]
  defs.forEach((d, idx) => {
    const t = timbreOf(d.id)
    const x = xs[idx]
    const s = st.seq[d.i]
    const active = s.playing
    ctx.save()
    rr(ctx, x, TOP, CW, CH, 10)
    ctx.fillStyle = active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = active ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, d.title, x + 10, TOP + 16, { fs: 10.4, weight: 800, color: '#263238' })
    lbl(ctx, d.sub, x + 10 + 62, TOP + 16, { fs: 7.4, weight: 600, color: '#90A4AE' })
    tagRight(ctx, x + CW - 8, TOP + 7, d.badge, { bg: d.badgeBg, stroke: d.badgeSt, color: d.badgeC, fs: 7.8, h: 18, padX: 6 })

    /* 手绘乐器 */
    const cx = x + CW / 2
    const cy = TOP + 62.5
    ICON_FN[d.id](ctx, cx, cy, 0.86)
    if (active) {
      const arcAt = {
        sine: [cx + 30, cy - 6], square: [cx + 17, cy + 33], sawtooth: [cx + 19, cy - 17],
      }[d.id] || [cx + 30, cy - 6]
      drawSoundArcs(ctx, arcAt[0], arcAt[1], t.color, st.time, true, { dir: 1, n: 3, r0: 5, step: 5 })
    }
    lbl(ctx, `${BASE_FREQ} Hz · 峰高相同 → 音调、响度相同`, cx, TOP + 105, { fs: 6.9, weight: 600, color: '#78909C', align: 'center' })

    /* 波形窗 */
    const wx = x + 10
    const wy = TOP + 111
    const ww = CW - 20
    const wh = 40
    drawWaveBox(ctx, wx, wy, ww, wh)
    ctx.save()
    rr(ctx, wx + 1, wy + 1, ww - 2, wh - 2, 5)
    ctx.clip()
    if (s.played) {
      drawTimbreWave(ctx, d.id, wx + 5, wy + wh / 2, ww - 10, 14.5, { color: t.color, lw: 1.7, glow: active })
    } else {
      ctx.strokeStyle = 'rgba(160,200,180,0.35)'
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(wx + 6, wy + wh / 2)
      ctx.lineTo(wx + ww - 6, wy + wh / 2)
      ctx.stroke()
      lbl(ctx, '点下方按钮 → 听一听', wx + ww / 2, wy + wh / 2 - 8, { fs: 6.8, weight: 600, color: 'rgba(180,210,195,0.75)', align: 'center' })
    }
    ctx.restore()
    lbl(ctx, '20 ms', wx + ww - 5, wy + 9, { fs: 6.0, weight: 700, color: 'rgba(200,230,201,0.7)', align: 'right', font: MONO })

    lbl(ctx, d.line1, cx, TOP + 162, { fs: 8.4, weight: 800, color: '#37474F', align: 'center' })
    lbl(ctx, d.line2, cx, TOP + 174, { fs: 7.5, weight: 600, color: '#607D8B', align: 'center' })
    ctx.restore()
  })

  lbl(ctx, '音调相同、响度相同，却能听出不同发声体 → 音色不同', 0, 94, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '音色：不同发声体发出的声音各有特色，是辨别发声体的重要依据（闭眼也能听出是谁在唱、是什么乐器）', 0, 116, { fs: 8.8, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ② 四种波形对比：同一 440 Hz、同一峰高、同一 20 ms 窗
 * ============================================================ */
function drawStep1(ctx, st) {
  const CW = 292
  const CH = 110
  const ys = [-140, -24]
  const xs = [-300, 8]
  TIMBRES.forEach((t, i) => {
    const x = xs[i % 2]
    const y = ys[Math.floor(i / 2)]
    const s = st.seq[i]
    const active = s.playing
    ctx.save()
    rr(ctx, x, y, CW, CH, 10)
    ctx.fillStyle = active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = active ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, `${t.wave} · ${t.source}`, x + 11, y + 14, { fs: 10.2, weight: 800, color: '#263238' })
    tagRight(ctx, x + CW - 8, y + 5, t.timbreShort, {
      bg: '#F1F8E9', stroke: '#A5D6A7', color: '#2E7D32', fs: 7.6, h: 17, padX: 6,
    })

    const sx = x + 10
    const sy = y + 24
    const sw = CW - 20
    const sh = 64
    const { ix, iw, iy } = drawScopeScreen(ctx, sx, sy, sw, sh, { cols: 10, rows: 4 })
    ctx.save()
    rr(ctx, sx + 1, sy + 1, sw - 2, sh - 2, 6)
    ctx.clip()
    drawTimbreWave(ctx, t.id, ix, iy, iw, 18.5, { color: t.color, lw: 1.9, glow: true })
    if (active) {
      const px = ix + iw * s.prog
      ctx.strokeStyle = 'rgba(255,255,255,0.4)'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(px, sy + 3)
      ctx.lineTo(px, sy + sh - 3)
      ctx.stroke()
    }
    ctx.restore()
    lbl(ctx, '0', sx + 5, sy + sh - 7, { fs: 5.8, weight: 700, color: 'rgba(200,230,201,0.7)', font: MONO })
    lbl(ctx, '20 ms', sx + sw - 5, sy + sh - 7, { fs: 5.8, weight: 700, color: 'rgba(200,230,201,0.7)', align: 'right', font: MONO })
    lbl(ctx, '峰高 4 格', sx + sw - 5, sy + 8, { fs: 5.8, weight: 700, color: active ? '#FFD54F' : 'rgba(200,230,201,0.7)', align: 'right' })

    lbl(ctx, `${t.shapeLong} · ${t.harmonicsShort === '只有基频' ? '只有基频 440 Hz' : t.harmonics}`, x + CW / 2, y + 99, {
      fs: 8.0, weight: 700, color: active ? '#E65100' : '#455A64', align: 'center',
    })
    ctx.restore()
  })

  lbl(ctx, '疏密相同（440 Hz → 音调相同）· 峰高相同（振幅相同 → 响度相同）· 只有形状不同', 0, 104, {
    fs: 10.8, color: '#263238', align: 'center', weight: 800,
  })
  lbl(ctx, '波形形状是声音的“波形指纹”：正弦圆滑 · 方波平顶陡跳 · 三角尖峰斜坡 · 锯齿缓升陡降 → 形状不同，音色不同', 0, 124, {
    fs: 8.2, color: '#607D8B', align: 'center', weight: 600,
  })
}

/* ============================================================
 * 步骤 ③ 频谱看谐波：基音 440 Hz + 泛音（谐波）
 * ============================================================ */
function drawStep2(ctx, st) {
  const x = -300
  const TOP = -138
  const CW = 600
  const CH = 216
  const rowX0 = x + 12
  const rowW = CW - 24
  const labW = 96
  const cols = spectrumColumns
  const colW = (rowW - labW - 6) / 6
  const bx0 = rowX0 + labW + 6

  ctx.save()
  rr(ctx, x, TOP, CW, CH, 10)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()

  lbl(ctx, '把声音“拆开”看：基音 440 Hz + 泛音（谐波，频率是 440 Hz 的整数倍）', x + 14, TOP + 16, { fs: 11.2, weight: 800, color: '#263238' })
  tagRight(ctx, x + CW - 10, TOP + 6, '谱柱高度 = 相对基音的幅度', { bg: '#F5F7FA', stroke: '#CFD8DC', color: '#607D8B', fs: 7.6, h: 19, padX: 7 })

  /* 列标题 */
  lbl(ctx, '音色（发声体）', rowX0 + 2, TOP + 38, { fs: 7.2, weight: 700, color: '#90A4AE' })
  for (let n = 1; n <= 6; n++) {
    const cx = bx0 + colW * (n - 1) + colW / 2
    lbl(ctx, n === 1 ? '1f 基音' : `${n}f`, cx, TOP + 34, { fs: 7.0, weight: 800, color: n === 1 ? '#E65100' : '#607D8B', align: 'center' })
    lbl(ctx, `${BASE_FREQ * n} Hz`, cx, TOP + 44, { fs: 6.2, weight: 600, color: '#90A4AE', align: 'center', font: MONO })
  }

  const rowH = 35
  const rowsTop = TOP + 52
  TIMBRES.forEach((t, i) => {
    const ry = rowsTop + i * (rowH + 1)
    const s = st.seq[i]
    const active = s.playing
    if (active) {
      rr(ctx, rowX0, ry, rowW, rowH, 7)
      ctx.fillStyle = 'rgba(255,193,7,0.13)'
      ctx.fill()
      ctx.strokeStyle = '#FB8C00'
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    /* 行标签 */
    lbl(ctx, `${t.wave} · ${t.source}`, rowX0 + 8, ry + 12, { fs: 8.6, weight: 800, color: active ? '#E65100' : '#37474F' })
    lbl(ctx, t.harmonics, rowX0 + 8, ry + 25, { fs: 6.6, weight: 600, color: '#78909C' })

    /* 基线与谱柱 */
    const baseY = ry + rowH - 4
    ctx.strokeStyle = 'rgba(120,144,156,0.45)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(bx0, baseY + 0.5)
    ctx.lineTo(bx0 + colW * 6, baseY + 0.5)
    ctx.stroke()
    const vals = cols(t.id)
    for (let n = 0; n < 6; n++) {
      const amp = vals[n]
      const cx = bx0 + colW * n + colW / 2
      const bw = 18
      if (amp > 0) {
        const bh = Math.max(2.2, amp * 24)
        rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 2.5)
        ctx.fillStyle = t.color
        ctx.fill()
        ctx.strokeStyle = 'rgba(38,50,56,0.25)'
        ctx.lineWidth = 0.7
        ctx.stroke()
        if (amp >= 0.03) {
          lbl(ctx, `${Math.round(amp * 100)}%`, cx, baseY - bh - 4.5, { fs: 5.8, weight: 700, color: active ? '#263238' : '#607D8B', align: 'center', font: MONO })
        }
      } else {
        ctx.strokeStyle = 'rgba(160,180,195,0.6)'
        ctx.lineWidth = 1.2
        ctx.beginPath()
        ctx.moveTo(cx - 4, baseY - 1.5)
        ctx.lineTo(cx + 4, baseY - 1.5)
        ctx.stroke()
      }
    }
    /* 行间分隔 */
    if (i < 3) {
      ctx.strokeStyle = 'rgba(220,230,238,0.9)'
      ctx.lineWidth = 0.8
      ctx.beginPath()
      ctx.moveTo(rowX0 + 4, ry + rowH + 0.5)
      ctx.lineTo(rowX0 + rowW - 4, ry + rowH + 0.5)
      ctx.stroke()
    }
  })

  lbl(ctx, '基音 440 Hz 决定音调；泛音（谐波）的组成和强弱不同 → 叠加出的波形形状不同 → 音色不同', x + CW / 2, TOP + CH - 9, {
    fs: 8.4, weight: 700, color: '#607D8B', align: 'center',
  })
  ctx.restore()

  lbl(ctx, '泛音（谐波）的个数和强弱不同 → 波形形状不同 → 音色不同', 0, 100, { fs: 11.2, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '正弦波只有基频；方波、三角波只有奇次谐波（三角波衰减更快）；锯齿波含全部谐波——泛音不改变音调，只改变音色', 0, 122, {
    fs: 8.2, color: '#607D8B', align: 'center', weight: 600,
  })
}

/* ============================================================
 * 步骤 ④ 音色由发声体决定 + 应用
 * ============================================================ */
function drawStep3(ctx, st) {
  const CW = 190
  const TOP = -140
  const CH = 138
  const xs = [-300, -95, 110]
  const defs = [
    {
      i: 0, id: 'sine', title: '音叉', badge: '正弦波 · 纯净', badgeBg: '#E3F2FD', badgeSt: '#90CAF9', badgeC: '#0D47A1',
      lines: ['发声体：金属叉臂', '谐波：只有 440 Hz 基频', '音色：纯净、柔和'],
    },
    {
      i: 1, id: 'square', title: '单簧管', badge: '近似方波 · 空洞', badgeBg: '#FFF8E1', badgeSt: '#FFD54F', badgeC: '#8A5A00',
      lines: ['发声体：簧片 + 空气柱', '谐波：奇次谐波突出', '音色：空洞、带鼻音'],
    },
    {
      i: 2, id: 'sawtooth', title: '小提琴', badge: '近似锯齿 · 明亮', badgeBg: '#FFEBEE', badgeSt: '#FF8A80', badgeC: '#B71C1C',
      lines: ['发声体：琴弦 + 共鸣箱', '谐波：全部谐波丰富', '音色：明亮、丰满'],
    },
  ]
  defs.forEach((d, idx) => {
    const t = timbreOf(d.id)
    const x = xs[idx]
    const s = st.seq[d.i]
    const active = s.playing
    ctx.save()
    rr(ctx, x, TOP, CW, CH, 10)
    ctx.fillStyle = active ? '#FFFDF6' : '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = active ? '#FB8C00' : '#CFD8DC'
    ctx.lineWidth = active ? 2.2 : 1.3
    ctx.stroke()

    lbl(ctx, d.title, x + 11, TOP + 15, { fs: 10.8, weight: 800, color: '#263238' })
    tagRight(ctx, x + CW - 8, TOP + 6, d.badge, { bg: d.badgeBg, stroke: d.badgeSt, color: d.badgeC, fs: 7.4, h: 17, padX: 5 })

    const cx = x + CW / 2
    const cy = TOP + 61
    ICON_FN[d.id](ctx, cx, cy, 0.8)
    if (active) {
      const arcAt = {
        sine: [cx + 28, cy - 6], square: [cx + 16, cy + 30], sawtooth: [cx + 18, cy - 16],
      }[d.id] || [cx + 28, cy - 6]
      drawSoundArcs(ctx, arcAt[0], arcAt[1], t.color, st.time, true, { dir: 1, n: 3, r0: 4.5, step: 4.5 })
    }

    d.lines.forEach((ln, k) => {
      lbl(ctx, ln, x + 12, TOP + 100 + k * 12, { fs: 7.6, weight: k === 2 ? 800 : 600, color: k === 2 ? '#E65100' : '#455A64' })
    })
    ctx.restore()
  })

  /* 应用条 */
  const by = TOP + CH + 10
  ctx.save()
  rr(ctx, -300, by, 600, 60, 10)
  ctx.fillStyle = '#FFF8E7'
  ctx.fill()
  ctx.strokeStyle = '#E6C37A'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, '🔎 音色的应用：听其声，辨其物', -286, by + 15, { fs: 10.0, weight: 800, color: '#8A5A00' })
  const apps = [
    '① 听声辨人：每个人声带结构不同，声音各有特色',
    '② 辨别乐器：闭着眼也能听出是笛子还是小提琴',
    '③ 挑西瓜、拍瓷器：敲一敲，听音色判断生熟好坏',
    '④ 听诊、检修机器：听声音是否正常判断故障',
  ]
  apps.forEach((a, i) => {
    lbl(ctx, a, i % 2 === 0 ? -286 : 6, by + 36 + Math.floor(i / 2) * 16, { fs: 8.2, weight: 600, color: '#5D4A1F' })
  })
  ctx.restore()

  lbl(ctx, '音色由发声体的材料、结构决定：即使音调、响度相同，不同发声体的波形也不同', 0, 94, { fs: 10.6, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '音调看频率（疏密）· 响度看振幅（高低 / 能量）· 音色看波形形状（谐波结构）——声音的三个特性', 0, 115, { fs: 8.4, color: '#607D8B', align: 'center', weight: 600 })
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
  ctx.fillText('音色与波形 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（与 chip 字体同口径测量，长句自动缩字号） */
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

export default function SoundTimbreScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {} })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createTimbreTone()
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
            if (ev.kind === 'play') tone.play(ev.timbre, { dur: ev.dur || 1.2 })
            else if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
          }
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.seq.map(q => (q.playing ? 1 : 0) + (q.played ? 1 : 0)).join('')}`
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
    '▶ 听一听：音叉 / 单簧管 / 小提琴',
    '▶ 依次播放并对比四种波形',
    '▶ 依次播放并看四种频谱',
    '▶ 听三种发声体的音色，找原因',
  ]
  const PRIMARY_RUN = [
    '1 号 音叉 → 2 号 单簧管 → 3 号 小提琴…',
    '正弦 → 方波 → 三角 → 锯齿…',
    '正弦 → 方波 → 三角 → 锯齿（频谱）…',
    '音叉 → 单簧管 → 小提琴…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['1 号 音叉', '正弦波 · 纯净', '#1565C0'],
      ['2 号 单簧管', '近似方波 · 空洞', '#8A5A00'],
      ['3 号 小提琴', '近似锯齿 · 明亮', '#C62828'],
    ]
    : step === 1
      ? [
        ['相同', '440 Hz · 峰高 4 格', '#2E7D32'],
        ['不同', '波形形状', '#E65100'],
        ['结论', '形状不同 → 音色不同', '#6A1B9A'],
      ]
      : step === 2
        ? [
          ['正弦波', '只有基频 440 Hz', '#1565C0'],
          ['方 / 三角波', '只有奇次谐波', '#E65100'],
          ['锯齿波', '全部谐波', '#C62828'],
        ]
        : [
          ['音调', '由频率决定', '#1565C0'],
          ['响度', '由振幅决定', '#E65100'],
          ['音色', '由材料、结构决定', '#2E7D32'],
        ]

  const footNote = step === 0
    ? '音调、响度相同，不同发声体的音色不同'
    : step === 1
      ? '疏密看音调，峰高看响度，形状看音色'
      : step === 2
        ? '谐波（泛音）为拓展内容：泛音组成不同 → 音色不同'
        : '音色由发声体的材料、结构决定'

  const title = '音色与波形'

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
        <NbSoundTimbreLab key={labKey} />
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
                <div style={styles.panelTitle}>🎵 音色与波形</div>
                <div style={styles.panelSub}>音调、响度相同时 · 波形形状与谐波结构 · 音色由发声体决定</div>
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