import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundWaveLab from './NbSoundWaveLab'
import { chip } from './brownianRig'
import {
  WAVE_TYPES, waveSample, harmonics,
} from './soundWaveModel'
import { createWaveTone } from './waveTone'

/**
 * SoundWaveScene — 声波可视化与发声（人教版八年级上册 声现象·声音的特性）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 声波可视化：扬声器发声 → 空气传声 → 话筒把声振动转成电信号 → 示波器显示正弦波形（440 Hz 纯音）
 *      示波器横轴时间、纵轴振幅；话筒+示波器用“转换法”把看不见的声振动显示出来
 *   ② 频率与音调：同一块 20 ms 屏幕上对比 261.6 Hz（do）与 523.3 Hz（高八度 do）：
 *      B 波更密 → T 更短 → 音调更高；T = 1/f，λ = v/f（340 m/s）；听觉范围 20 Hz~20 000 Hz
 *   ③ 振幅与响度：同一把音叉 440 Hz，先轻敲后重敲：疏密相同（音调相同），振幅不同 → 响度不同
 *   ④ 波形与音色：同 f、同振幅，正弦/方波/三角/锯齿四种波形 + 频谱（谐波柱）：
 *      只有基频 / 奇次 1,3,5…∝1/n / 奇次 ∝1/n² / 全部 1,2,3…∝1/n → 波形不同 → 音色不同
 *
 * Tab2 自己动手：NbSoundWaveLab（信号发生器 + 扬声器 + 话筒 + 示波器，写实实验台，可调频率/振幅/波形/拍频）。
 * 物理口径统一在 soundWaveModel.js；音效统一在 waveTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui'
const INK = '#2F2A26'

const DUR = [4.4, 5.2, 4.4, 5.4]

const STEPS = [
  { short: '① 声波可视化', name: '① 声波可视化：示波器把声音“画”出来' },
  { short: '② 频率与音调', name: '② 频率与音调：波形越密，音调越高' },
  { short: '③ 振幅与响度', name: '③ 振幅与响度：波峰越高，响度越大' },
  { short: '④ 波形与音色', name: '④ 波形与音色：波形不同，音色不同' },
]

const STEP_GUIDE = {
  0: [
    '把话筒对着扬声器，话筒接到示波器的 CH1 输入端（本实验用信号发生器 + 电子扬声器，读数更稳定）。',
    '接通 440 Hz 正弦信号，扬声器的纸盆开始来回振动，发出声音（A4，la 音）。',
    '纸盆推动空气形成声波，传到话筒；话筒里的膜片跟着振动，把声振动转变成变化的电压（声→电）。',
    '示波器把电压随时间的变化“画”在屏幕上：横轴是时间，纵轴是振幅（电压）——这就是声波的波形。',
  ],
  1: [
    '先后让两把音叉发声：A 是 261.6 Hz（中音 do，C4），B 是 523.3 Hz（高八度的 do，C5）；示波器屏幕上用相同的时间窗口 20 ms 对比。',
    'A：周期 T = 1/f = 1/261.6 s ≈ 3.82 ms，波长 λ = v/f = 340/261.6 m ≈ 1.30 m。',
    'B：周期 T ≈ 1.91 ms，波长 λ ≈ 0.65 m。频率变成 2 倍，周期和波长都变成 1/2。',
    '相同的 20 ms 内 B 的波更密（圈数更多）；听一听，B 的音调明显比 A 高 → 频率越高，音调越高。',
  ],
  2: [
    '用同一把 440 Hz 的音叉（或同一扬声器），第一次用较小的力轻敲，第二次用较大的力重敲。',
    '看屏幕上的波形：两次的疏密（频率）完全一样 → 音调相同，都是 440 Hz。',
    '轻敲时波形上下起伏小（振幅小），听到的声音弱（响度小）；重敲时振幅大，听到的声音强（响度大）。',
    '结论：响度由振幅决定，振幅越大响度越大；响度还与距声源的远近有关（本实验距离相同）。',
  ],
  3: [
    '让信号发生器保持 f = 440 Hz、振幅（音量）相同，只把波形依次切换为：正弦波、方波、三角波、锯齿波，听一听声音有什么不同。',
    '示波器上四种波形的形状不同；右侧频谱柱表示各次谐波（n=1 是基频，n=2,3… 是谐波）的相对强弱。',
    '正弦波只有基频；方波含奇次谐波 1,3,5…（幅度约 ∝1/n）；三角波也只含奇次谐波，但按 1/n² 衰减更快；锯齿波含全部谐波 1,2,3…（∝1/n）。',
    '频率、振幅相同而波形不同，声音的音色不同；音色由发声体本身的材料、结构决定（实际乐器的波形比这四种更复杂）。',
  ],
}

const STEP_NOTES = {
  0: [
    '示波器横轴是时间、纵轴是振幅（电压），不是“声波在空间里的疏密图”——声波本身是纵波。',
    '话筒的作用是“声 → 电”转换（转换法）；示波器把电信号随时间的变化显示成波形。',
    '本实验用音频信号发生器驱动扬声器，频率、波形、振幅都方便调节；真实音叉发声近似正弦波。',
    '发声体振动产生声音，振动停止、发声停止，但已经发出的声波还会继续传播一小段。',
  ],
  1: [
    '频率 f 是每秒振动的次数（Hz）；周期 T 是振动一次的时间（s），T = 1/f，两者互为倒数。',
    '音调高低由频率决定，与振幅无关；人耳能听到的频率范围约 20 Hz ~ 20 000 Hz。',
    '低于 20 Hz 的叫次声波（大象、地震等），高于 20 000 Hz 的叫超声波（蝙蝠、B 超、声呐），人都听不到。',
    '波长 λ = v / f 中的 v 是声速：15℃ 空气中 v = 340 m/s；频率越高，波长越短。',
  ],
  2: [
    '响度由振幅决定，振幅越大响度越大；音调由频率决定，两者不要混淆（“用力敲”改变响度，“敲得更快/换小音叉”改变音调）。',
    '响度还跟离声源的远近、声音分散的程度有关：距离越远，听到的声音越小。',
    '音叉的振动很微小，可用转换法（乒乓球、水花等）把振动放大显示；示波器则是通过话筒把声振动转成电信号后显示波形。比较振幅要在同一时间窗口、同一纵轴标尺下进行。',
    '实验中“轻敲、重敲”同一把音叉，频率不变（音调相同），改变的只是振幅（响度）。',
  ],
  3: [
    '音色由发声体的材料、结构决定；不同发声体即使音调、响度相同，波形（谐波成分）也不同，所以能“听声辨人、分辨乐器”。',
    '正弦波只有基频，是理想纯音；方波、三角波只含奇次谐波（但衰减规律不同：方波∝1/n，三角波∝1/n²）；锯齿波含全部整数倍谐波（∝1/n）。',
    '频谱图的横轴是频率（图中按基频的整数倍 n 标出各次谐波），纵轴是振幅（相对强度）；基频决定音调，谐波成分决定音色。',
    '实际乐器（小提琴、钢琴、长笛等）的波形不是标准方波/锯齿波，但都包含基频和一系列谐波，只是强弱不同。',
  ],
}

const CONCLUSION = {
  0: '声源的振动推动空气形成声波；话筒把声振动转变成电信号（声→电），示波器把电信号随时间的变化显示成波形：横轴时间，纵轴振幅（电压）。',
  1: '相同时间内波形越密（频率越高、周期越短），音调越高：f = 1/T，λ = v/f（v = 340 m/s）。人耳听觉范围 20 Hz ~ 20 000 Hz。',
  2: '两次波形疏密相同 → 频率相同、音调相同；重敲时波形振幅大、响度大。响度由振幅决定（还与距声源远近有关）。',
  3: '同 f、同振幅时，波形不同 → 谐波成分不同 → 音色不同。音色由发声体本身的材料和结构决定。',
}

const LESSON = {
  purpose: '看不见、摸不着的声音振动，怎样才能“看见”它？声音的高低（音调）、强弱（响度）和不同发声体的“味道”（音色）分别由什么决定？',
  principle: '话筒把声振动转变成电信号，示波器显示电信号随时间变化的波形（横轴时间、纵轴振幅）。频率决定音调：单位时间内振动次数越多、波形越密，音调越高，T = 1/f，λ = v/f。振幅决定响度：频率相同时振幅越大、响度越大。波形决定音色：频率和振幅相同时，谐波成分不同、波形不同，音色就不同（正弦只有基频；方波、三角波只含奇次谐波，分别约按 1/n、1/n² 衰减；锯齿波含全部谐波，约按 1/n 衰减）。',
  apparatus: '音频信号发生器（或四种波形电子音源）、扬声器、话筒（麦克风）、示波器（CH1 接话筒）、两种频率音叉（261.6 Hz 与 523.3 Hz）、连接导线。',
}

const HANDS_ON = {
  task: '在右侧器材台按顺序点卡片装好示波器、信号发生器、扬声器、话筒（接好 CH1 导线），再：① 点「▶ 发声」让扬声器发出 440 Hz 正弦波，听一听、看示波器屏幕上的正弦波形；② 拖动「频率」滑块从 261.6 Hz 到 523.3 Hz，看波形变密、听到音调变高；③ 拖动「振幅」滑块到小/大，看波峰变矮/变高、听到声音变弱/变强；④ 依次点击正弦波 / 方波 / 三角波 / 锯齿波，看波形形状与右侧谐波谱变化、听音色差异；⑤ 打开「拍频」，把第二声源调到 f₂ = f₁ + Δf，听忽强忽弱的“哇哇”声，看示波器上的拍频包络。',
  apparatus: '数字示波器（约 260×116 mm，CH1 接话筒，屏幕 148×90 mm）、音频信号发生器（约 100×80 mm，面板带数码显示、旋钮、拨动式电源开关）、扬声器（约 90×90 mm 桌面音箱，纸盆朝前）、桌面话筒（高约 93 mm，带底座与连接线）。画布内 1 cm = 10 px。',
  tips: '先装示波器和信号发生器，再装扬声器与话筒（顺序不对会提示）；发声前先点「▶ 发声」再打开发声状态；比较音调/响度/音色要控制变量——比音调只改频率，比响度只改振幅，比音色只改波形；示波器上比较振幅必须在同一时间窗口和同一纵轴标尺下；拍频声“忽强忽弱”的频率等于 |f₁−f₂|，不是 f₁ 或 f₂。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = u => {
  const x = clamp01(u)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

/** 时间 t → 当前步骤状态（画布、侧栏、音效共用同一份） */
function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur) }
  const silent = { type: 'sine', freq: 440, amp: 0 }

  if (step === 0) {
    const T_HIT = 0.85
    const hit = tt >= T_HIT
    const waveGrow = hit ? ease(clamp01((tt - T_HIT) / 0.55)) : 0
    const cone = hit ? Math.sin(tt * Math.PI * 2 * 4) * waveGrow : 0
    const tone = hit && !done
      ? { type: 'sine', freq: 440, amp: 0.85 * clamp01((tt - T_HIT) / 0.06) }
      : silent
    return { ...base, hit, waveGrow, cone, tone }
  }

  if (step === 1) {
    const T_A = 0.45
    const T_B = 2.65
    const T_B_END = T_B + 2.0
    const activeA = tt >= T_A && tt < T_B
    const activeB = tt >= T_B && tt < T_B_END
    const growA = ease(clamp01((tt - T_A) / 0.3))
    const growB = ease(clamp01((tt - T_B) / 0.3))
    let tone = silent
    if (activeA) tone = { type: 'sine', freq: 261.63, amp: 0.82 }
    else if (activeB) tone = { type: 'sine', freq: 523.25, amp: 0.82 }
    return { ...base, activeA, activeB, growA, growB, tone }
  }

  if (step === 2) {
    const T_SOFT = 0.6
    const T_HARD = 2.25
    const soft = ease(clamp01((tt - T_SOFT) / 0.22))
    const hard = ease(clamp01((tt - T_HARD) / 0.22))
    let tone = silent
    if (!done && tt >= T_SOFT) {
      tone = tt < T_HARD
        ? { type: 'sine', freq: 440, amp: 0.3 * soft }
        : { type: 'sine', freq: 440, amp: 0.92 * hard }
    }
    return { ...base, soft, hard, tone }
  }

  const T0 = 0.35
  const SEG = 1.15
  const idx = tt < T0 ? -1 : Math.min(3, Math.floor((tt - T0) / SEG))
  const segU = idx >= 0 ? ease(clamp01((tt - T0 - idx * SEG) / 0.32)) : 0
  const tone = (!done && idx >= 0)
    ? { type: WAVE_TYPES[idx].key, freq: 440, amp: 0.72 }
    : silent
  return { ...base, idx, segU, tone }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.hit) return '扬声器还没有发声，示波器上只有一条直线'
    return '扬声器发声 → 空气传声 → 话筒（声→电）→ 示波器画出正弦波形（440 Hz 纯音）'
  }
  if (step === 1) {
    if (st.time < 0.45) return '两把音叉：261.6 Hz（do）与 523.3 Hz（高八度 do），放在同一块 20 ms 屏幕上对比'
    if (st.time < 2.65) return 'A：261.6 Hz，T = 3.82 ms，λ = 1.30 m，音调较低（do）'
    if (st.time < 4.65) return 'B：523.3 Hz，T = 1.91 ms，λ = 0.65 m，波形更密 → 音调更高（高八度 do）'
    return '频率越高 → 波形越密（周期越短）→ 音调越高：f = 1/T，λ = v/f（v = 340 m/s）'
  }
  if (step === 2) {
    if (st.time < 0.6) return '同一把音叉（440 Hz）：准备用大小不同的力分别敲击一次'
    if (st.time < 2.25) return '轻敲：波形起伏小（振幅小）→ 听到的声音弱（响度小）'
    if (st.time < 3.3) return '重敲：频率不变，波形起伏变大（振幅大）→ 听到的声音强（响度大）'
    return '两次疏密相同（音调相同）→ 振幅越大，响度越大；响度还与距声源远近有关'
  }
  if (st.idx < 0) return '四块屏幕都是 f = 440 Hz、振幅相同，只是波形不同：听一听有什么区别？'
  if (st.done) return '同 f、同振幅，波形不同 → 谐波成分不同 → 音色不同（由发声体的材料、结构决定）'
  if (st.idx === 0) return '正弦波：只有基频，频谱只有 1 根柱 → 听起来“纯”（音叉近似）'
  if (st.idx === 1) return '方波：平顶陡边，只含奇次谐波 1、3、5…（约 ∝1/n）→ 音色与正弦波不同'
  if (st.idx === 2) return '三角波：尖顶斜边，只含奇次谐波且衰减更快（约 ∝1/n²）→ 声音更柔和'
  return '锯齿波：斜坡陡降，含全部谐波 1、2、3…（约 ∝1/n）→ 音色更丰富明亮'
}

/* ---------- 画布通用绘制工具 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left' } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${FONT}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.5)
  ctx.restore()
}

/** 左对齐胶囊标签，返回宽度 */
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

/** 右对齐胶囊标签（rightX 为右边缘） */
function tagRight(ctx, rightX, y, text, opts = {}) {
  const { fs = 10.5, padX = 9 } = opts
  ctx.save()
  ctx.font = `${opts.weight || 700} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

function drawGrid(ctx, x, y, w, h, cols, rows, color = 'rgba(110,220,160,0.2)') {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 0.8
  for (let i = 1; i < cols; i++) {
    const xx = x + (w * i) / cols
    ctx.beginPath()
    ctx.moveTo(xx, y)
    ctx.lineTo(xx, y + h)
    ctx.stroke()
  }
  for (let j = 1; j < rows; j++) {
    const yy = y + (h * j) / rows
    ctx.beginPath()
    ctx.moveTo(x, yy)
    ctx.lineTo(x + w, yy)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(150,240,190,0.32)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(x, y + h / 2)
  ctx.lineTo(x + w, y + h / 2)
  ctx.stroke()
  ctx.restore()
}

/** 屏幕上的波形线：fn(u) ∈ [-1,1]，ampPx 为满幅像素 */
function drawTrace(ctx, x, y, w, h, fn, ampPx, {
  color = '#7CFFB2', lw = 2.2, glow = true, n = 220,
} = {}) {
  const cy = y + h / 2
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i <= n; i++) {
    const u = i / n
    const yy = cy - fn(u) * ampPx
    if (i === 0) ctx.moveTo(x + u * w, yy)
    else ctx.lineTo(x + u * w, yy)
  }
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  if (glow) {
    ctx.shadowColor = color
    ctx.shadowBlur = 6
  }
  ctx.stroke()
  ctx.restore()
}

function knob(ctx, x, y, r, ang = -0.8) {
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.15, x, y, r)
  g.addColorStop(0, '#EDF2F5')
  g.addColorStop(0.62, '#8C9CA7')
  g.addColorStop(1, '#37444D')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#141B20'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + Math.cos(ang) * r * 0.22, y + Math.sin(ang) * r * 0.22)
  ctx.lineTo(x + Math.cos(ang) * r * 0.82, y + Math.sin(ang) * r * 0.82)
  ctx.strokeStyle = '#F7FAFC'
  ctx.lineWidth = 1.5
  ctx.stroke()
}

/** 仪器机壳（纵向渐变 + 高光 + 描边） */
function casing(ctx, x, y, w, h, r, top = '#5D6E79', bot = '#222C33') {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, top)
  g.addColorStop(1, bot)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#0C1216'
  ctx.lineWidth = 1.6
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x + r, y + 3.5)
  ctx.lineTo(x + w - r, y + 3.5)
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
}

/** 示波器右侧旋钮/BNC 面板（x0 为屏幕右边缘，box 为整机范围） */
function scopePanel(ctx, bx, by, bw, bh, { led = false, jackX, jackY, labelY } = {}) {
  const jx = jackX ?? bx + bw - 28
  const jy = jackY ?? by + bh - 22
  knob(ctx, bx + bw - 58, by + 22, 9, -0.9)
  knob(ctx, bx + bw - 24, by + 22, 9, 0.7)
  knob(ctx, bx + bw - 58, by + 50, 7, -0.4)
  knob(ctx, bx + bw - 24, by + 50, 7, 1.2)
  /* BNC 输入口 */
  ctx.beginPath()
  ctx.arc(jx, jy, 6, 0, Math.PI * 2)
  ctx.fillStyle = '#C8D2D8'
  ctx.fill()
  ctx.strokeStyle = '#2A343B'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(jx, jy, 2.3, 0, Math.PI * 2)
  ctx.fillStyle = '#1B2328'
  ctx.fill()
  lbl(ctx, 'CH1', jx, labelY ?? jy + 10, { fs: 7, weight: 700, color: 'rgba(220,235,242,0.85)', align: 'center' })
  /* 电源指示灯 */
  ctx.beginPath()
  ctx.arc(bx + bw - 16, by + bh - 12, 3, 0, Math.PI * 2)
  if (led) {
    ctx.save()
    ctx.shadowColor = '#69F0AE'
    ctx.shadowBlur = 7
    ctx.fillStyle = '#69F0AE'
    ctx.fill()
    ctx.restore()
  } else {
    ctx.fillStyle = '#465763'
    ctx.fill()
  }
}

/* ================= Tab1 各步骤绘制 ================= */

/** ① 声波可视化：扬声器 → 声波弧 → 话筒 → 示波器 */
function drawStepVisualize(ctx, st) {
  const hit = st.hit
  const tt = st.time

  /* 扬声器（声源） */
  casing(ctx, -286, 26, 72, 92, 7, '#4A5762', '#1B2329')
  const scx = -250
  const scy = 72
  ctx.beginPath()
  ctx.arc(scx, scy, 28, 0, Math.PI * 2)
  ctx.fillStyle = '#11171B'
  ctx.fill()
  ctx.strokeStyle = '#8A9AA5'
  ctx.lineWidth = 2
  ctx.stroke()
  const dx = hit ? st.cone * 2.2 : 0
  const rg = ctx.createRadialGradient(scx - 4 + dx, scy - 4, 2, scx + dx, scy, 22)
  rg.addColorStop(0, '#8799A6')
  rg.addColorStop(0.7, '#3A4751')
  rg.addColorStop(1, '#1A2228')
  ctx.beginPath()
  ctx.arc(scx + dx, scy, 21, 0, Math.PI * 2)
  ctx.fillStyle = rg
  ctx.fill()
  ctx.strokeStyle = 'rgba(170,190,204,0.5)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.arc(scx + dx, scy, 14, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(scx + dx, scy, 7, 0, Math.PI * 2)
  ctx.fillStyle = '#9CAEB9'
  ctx.fill()
  /* 声波弧（发声后向右传播） */
  if (hit && st.waveGrow > 0.01) {
    for (let k = 0; k < 4; k++) {
      const r = 12 + ((tt * 78 + k * 18) % 72)
      const a = (1 - (r - 12) / 72) * 0.85 * st.waveGrow
      ctx.beginPath()
      ctx.arc(-203, 72, r, -0.72, 0.72)
      ctx.strokeStyle = `rgba(255,152,0,${a.toFixed(3)})`
      ctx.lineWidth = 2.2
      ctx.lineCap = 'round'
      ctx.stroke()
    }
  }

  /* 话筒（声 → 电） */
  ctx.beginPath()
  ctx.moveTo(-34, 84)
  ctx.lineTo(-34, 108)
  ctx.strokeStyle = '#55646E'
  ctx.lineWidth = 3.2
  ctx.stroke()
  rr(ctx, -58, 108, 48, 8, 4)
  ctx.fillStyle = '#3B4851'
  ctx.fill()
  ctx.strokeStyle = '#141B20'
  ctx.lineWidth = 1.2
  ctx.stroke()
  rr(ctx, -47, 44, 26, 40, 11)
  const mg = ctx.createLinearGradient(-47, 0, -21, 0)
  mg.addColorStop(0, '#5A6A76')
  mg.addColorStop(0.5, '#2F3B44')
  mg.addColorStop(1, '#1A2228')
  ctx.fillStyle = mg
  ctx.fill()
  ctx.strokeStyle = '#0F1519'
  ctx.lineWidth = 1.4
  ctx.stroke()
  ctx.save()
  ctx.strokeStyle = 'rgba(185,205,218,0.55)'
  ctx.lineWidth = 1
  for (let ly = 51; ly <= 67; ly += 4) {
    ctx.beginPath()
    ctx.moveTo(-43, ly)
    ctx.lineTo(-25, ly)
    ctx.stroke()
  }
  ctx.restore()
  ctx.beginPath()
  ctx.moveTo(-45, 74)
  ctx.lineTo(-23, 74)
  ctx.strokeStyle = 'rgba(200,215,225,0.5)'
  ctx.lineWidth = 1.2
  ctx.stroke()
  /* 话筒拾音指示灯 */
  ctx.beginPath()
  ctx.arc(-34, 79, 2.2, 0, Math.PI * 2)
  ctx.fillStyle = hit ? '#69F0AE' : '#4A5A64'
  ctx.fill()

  /* 示波器 */
  casing(ctx, 52, 18, 240, 108, 8, '#5D6E79', '#222C33')
  rr(ctx, 62, 28, 150, 88, 4)
  ctx.fillStyle = '#0B1F18'
  ctx.fill()
  ctx.strokeStyle = '#080C0A'
  ctx.lineWidth = 2
  ctx.stroke()
  drawGrid(ctx, 62, 28, 150, 88, 6, 4)
  if (st.waveGrow > 0.01) {
    drawTrace(ctx, 62, 28, 150, 88, u => Math.sin(Math.PI * 2 * u * 3 - tt * Math.PI * 2 * 0.55), 30 * st.waveGrow, { color: '#7CFFB2', lw: 2.2 })
    lbl(ctx, '正弦波 · 440 Hz', 67, 37, { fs: 8, weight: 700, color: 'rgba(170,255,210,0.9)' })
  } else {
    drawTrace(ctx, 62, 28, 150, 88, () => 0, 0, { color: 'rgba(124,255,178,0.5)', lw: 1.8, glow: false })
    lbl(ctx, '未发声', 67, 37, { fs: 8, weight: 700, color: 'rgba(170,255,210,0.55)' })
  }
  scopePanel(ctx, 52, 18, 240, 108, { led: hit, jackX: 236, jackY: 104, labelY: 114 })

  /* 话筒 → 示波器 CH1 的导线 */
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-42, 84)
  ctx.bezierCurveTo(-8, 140, 110, 142, 236, 104)
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()

  /* 流程说明 */
  lbl(ctx, '发声（扬声器） → 空气传声 → 话筒（声电转换） → 示波器（显示波形）', 0, -106, {
    fs: 11.5, weight: 800, color: '#37474F', align: 'center',
  })
  lbl(ctx, '示波器把看不见的振动“画”成波形：横轴表示时间，纵轴表示振幅（话筒输出的电压）', 0, -84, {
    fs: 9.6, weight: 600, color: '#607D8B', align: 'center',
  })
  lbl(ctx, '空气声波（纵波）→', -166, 8, { fs: 9.5, weight: 700, color: '#E65100', align: 'center' })
  tagRight(ctx, 300, -166, hit ? '正弦波 · 440 Hz · 纯音' : '未发声：示波器只有一条直线', {
    bg: hit ? '#E8F5E9' : '#ECEFF1',
    stroke: hit ? '#A5D6A7' : '#CFD8DC',
    color: hit ? '#2E7D32' : '#607D8B',
    fs: 9.6, h: 19,
  })

  /* 器材标签 */
  lbl(ctx, '扬声器（声源）', -250, 134, { fs: 10, weight: 700, color: '#37474F', align: 'center' })
  lbl(ctx, '话筒（声 → 电）', -34, 134, { fs: 10, weight: 700, color: '#37474F', align: 'center' })
  lbl(ctx, '示波器（显示波形）', 172, 141, { fs: 10, weight: 700, color: '#37474F', align: 'center' })
}

/** ② 频率与音调：同一块 20 ms 屏幕，A 261.6 Hz vs B 523.3 Hz */
function drawStepPitch(ctx, st) {
  const tt = st.time
  const panels = [
    {
      y: -110, tag: 'A', f: 261.63, fTxt: '261.6 Hz', T: '3.82 ms', wl: '1.30 m',
      pitch: '较低（do）', trace: '#6FD3FF', deep: '#1565C0',
      alpha: st.activeB ? 0.4 : 1, act: st.activeA, grow: st.growA,
    },
    {
      y: -8, tag: 'B', f: 523.25, fTxt: '523.3 Hz', T: '1.91 ms', wl: '0.65 m',
      pitch: '高（高八度 do）', trace: '#FFC46B', deep: '#D84315',
      alpha: st.activeA ? 0.4 : 1, act: st.activeB, grow: st.growB,
    },
  ]
  const H = 80
  for (const p of panels) {
    /* 左侧信息块 */
    ctx.save()
    ctx.globalAlpha = p.alpha
    ctx.fillStyle = p.deep
    ctx.beginPath()
    ctx.roundRect(-298, p.y + 4, 4, 64, 2)
    ctx.fill()
    lbl(ctx, `${p.tag} · 音调${p.pitch}`, -288, p.y + 13, { fs: 11, weight: 800, color: '#263238' })
    lbl(ctx, `f = ${p.fTxt}`, -288, p.y + 32, { fs: 14, weight: 800, color: p.deep })
    lbl(ctx, `T = 1/f = ${p.T}`, -288, p.y + 49, { fs: 10.2, weight: 700, color: '#37474F' })
    lbl(ctx, `λ = v/f = ${p.wl}（v = 340 m/s）`, -288, p.y + 64, { fs: 9.6, weight: 600, color: '#546E7A' })

    /* 屏幕 */
    rr(ctx, -40, p.y, 340, H, 6)
    ctx.fillStyle = '#0B1F18'
    ctx.fill()
    ctx.strokeStyle = p.deep
    ctx.lineWidth = 1.4
    ctx.stroke()
    drawGrid(ctx, -40, p.y, 340, H, 8, 4)
    if (p.grow > 0.01) {
      drawTrace(
        ctx, -40, p.y, 340, H,
        u => Math.sin(Math.PI * 2 * p.f * (u * 0.020) - tt * 1.4 * (p.act ? 1 : 0.35)),
        26 * p.grow,
        { color: p.trace, lw: 2.2 },
      )
    }
    lbl(ctx, `${p.tag}：${p.fTxt} · T = ${p.T}`, -31, p.y + 12, { fs: 8.8, weight: 700, color: 'rgba(205,255,228,0.9)' })
    if (p.act) {
      tagRight(ctx, 293, p.y + 5, '♪ 正在发声', {
        bg: 'rgba(255,255,255,0.12)', stroke: p.trace, color: '#F2FFF8', fs: 8.2, h: 15, padX: 7,
      })
    }
    ctx.restore()
  }
  lbl(ctx, '屏幕宽度都是相同的 20 ms：B 的波形更密（周期短、频率高）→ 音调更高', 0, 92, {
    fs: 10, weight: 700, color: '#37474F', align: 'center',
  })
  lbl(ctx, '人耳听觉范围 20 Hz ~ 20 000 Hz（< 20 Hz 次声波，> 20 000 Hz 超声波，都听不到）', 0, 108, {
    fs: 9, weight: 600, color: '#607D8B', align: 'center',
  })
  tagRight(ctx, 300, -166, '同响度（振幅相同）· v = 340 m/s', {
    bg: '#E3F2FD', stroke: '#90CAF9', color: '#1565C0', fs: 9.6, h: 19,
  })
}

/** ③ 振幅与响度：同一把音叉 440 Hz，轻敲 / 重敲 */
function drawStepLoudness(ctx, st) {
  const tt = st.time
  const softOn = st.soft > 0.12
  const hardOn = st.hard > 0.06

  /* 左列：轻敲 / 重敲两张卡片 */
  const cards = [
    { y: -104, title: '轻敲（用较小的力）', sub: '波形振幅小 → 响度小', c: '#1565C0', hot: softOn && !hardOn, amp: 7 },
    { y: -30, title: '重敲（用较大的力）', sub: '波形振幅大 → 响度大', c: '#D84315', hot: hardOn, amp: 13 },
  ]
  for (const cd of cards) {
    rr(ctx, -298, cd.y, 236, 62, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = cd.hot ? cd.c : '#CFD8DC'
    ctx.lineWidth = cd.hot ? 1.8 : 1.2
    ctx.stroke()
    ctx.fillStyle = cd.c
    ctx.beginPath()
    ctx.roundRect(-292, cd.y + 8, 4, 46, 2)
    ctx.fill()
    lbl(ctx, cd.title, -282, cd.y + 19, { fs: 11.4, weight: 800, color: cd.c })
    lbl(ctx, cd.sub, -282, cd.y + 41, { fs: 10.4, weight: 700, color: '#37474F' })
    /* 右侧迷你波：同疏密、不同高度 */
    ctx.save()
    ctx.beginPath()
    ctx.rect(-116, cd.y + 8, 48, 46)
    ctx.clip()
    const amp = cd.amp
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const u = i / 60
      const xx = -114 + u * 44
      const yy = cd.y + 31 - amp * Math.sin(Math.PI * 2 * u * 4)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.strokeStyle = cd.c
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()
  }

  /* 中间说明文字 */
  lbl(ctx, '两次音叉频率都是 440 Hz', -180, 50, { fs: 10.2, weight: 700, color: '#37474F', align: 'center' })
  lbl(ctx, '→ 波形疏密相同 → 音调相同', -180, 65, { fs: 10, weight: 600, color: '#546E7A', align: 'center' })
  ctx.save()
  ctx.globalAlpha = hardOn ? 1 : 0.35
  lbl(ctx, '振幅越大，响度越大', -180, 86, { fs: 12.5, weight: 800, color: '#E65100', align: 'center' })
  ctx.restore()
  lbl(ctx, '响度还与距声源远近有关：越远响度越小', -180, 104, { fs: 9, weight: 600, color: '#607D8B', align: 'center' })

  /* 示波器（大屏幕） */
  casing(ctx, -48, -112, 348, 138, 8, '#5D6E79', '#222C33')
  const sx = -38
  const sy = -102
  const sw = 254
  const sh = 118
  rr(ctx, sx, sy, sw, sh, 4)
  ctx.fillStyle = '#0B1F18'
  ctx.fill()
  ctx.strokeStyle = '#080C0A'
  ctx.lineWidth = 2
  ctx.stroke()
  drawGrid(ctx, sx, sy, sw, sh, 8, 5)
  const cy = sy + sh / 2
  const wave = u => Math.sin(Math.PI * 2 * 440 * (u * 0.008) - tt * 1.2)

  if (st.soft > 0.01) {
    ctx.save()
    ctx.globalAlpha = hardOn ? 0.45 : 1
    drawTrace(ctx, sx, sy, sw, sh, wave, 13 * st.soft, { color: '#6FD3FF', lw: 2.2 })
    ctx.restore()
  }
  if (st.hard > 0.01) {
    drawTrace(ctx, sx, sy, sw, sh, wave, 40 * st.hard, { color: '#FFB74D', lw: 2.4 })
  }

  /* 振幅标注 */
  if (st.soft > 0.2 && !hardOn) {
    ctx.save()
    ctx.strokeStyle = 'rgba(111,211,255,0.9)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-22, cy - 13 * st.soft)
    ctx.lineTo(-22, cy + 13 * st.soft)
    ctx.stroke()
    lbl(ctx, 'A（小）', -17, cy + 13 * st.soft + 9, { fs: 8.4, weight: 700, color: 'rgba(111,211,255,0.95)' })
    ctx.restore()
  }
  if (st.hard > 0.3) {
    ctx.save()
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(-22, cy - 40 * st.hard)
    ctx.lineTo(-22, cy + 40 * st.hard)
    ctx.moveTo(-26, cy - 40 * st.hard)
    ctx.lineTo(-18, cy - 40 * st.hard)
    ctx.moveTo(-26, cy + 40 * st.hard)
    ctx.lineTo(-18, cy + 40 * st.hard)
    ctx.stroke()
    lbl(ctx, 'A（大）', -17, cy - 40 * st.hard - 8, { fs: 8.4, weight: 700, color: 'rgba(255,255,255,0.92)' })
    ctx.restore()
  }
  lbl(ctx, '横轴：同一时间窗口 8 ms', 212, 8, { fs: 7.6, weight: 600, color: 'rgba(170,255,210,0.75)', align: 'right' })
  scopePanel(ctx, -48, -112, 348, 138, { led: softOn || hardOn, jackX: 252, jackY: -14, labelY: -4 })

  if (hardOn) {
    tagRight(ctx, 300, -166, '重敲 · 振幅大 · 响度大', {
      bg: '#FFF3E0', stroke: '#FFB74D', color: '#D84315', fs: 9.6, h: 19,
    })
  } else if (softOn) {
    tagRight(ctx, 300, -166, '轻敲 · 振幅小 · 响度小', {
      bg: '#E3F2FD', stroke: '#90CAF9', color: '#1565C0', fs: 9.6, h: 19,
    })
  } else {
    tagRight(ctx, 300, -166, '同一把音叉 · 440 Hz', {
      bg: '#ECEFF1', stroke: '#CFD8DC', color: '#546E7A', fs: 9.6, h: 19,
    })
  }
}

/** ④ 波形与音色：四块面板（波形 + 谐波频谱） */
function drawStepTimbre(ctx, st) {
  const tt = st.time
  const specs = [
    { key: 'sine', title: '正弦波：只有基频 f', color: '#6FD3FF' },
    { key: 'square', title: '方波：奇次谐波 1, 3, 5…', color: '#FF8A65' },
    { key: 'triangle', title: '三角波：奇次谐波（衰减快）', color: '#A5D6A7' },
    { key: 'sawtooth', title: '锯齿波：全部谐波 1, 2, 3…', color: '#FFD54F' },
  ]
  const pos = [[-302, -126], [8, -126], [-302, -26], [8, -26]]
  const PW = 290
  const PH = 92

  specs.forEach((sp, i) => {
    const [px, py] = pos[i]
    const isActive = st.idx === i
    const passed = i < st.idx || st.done
    const full = isActive || passed
    const grow = passed ? 1 : isActive ? Math.max(0.25, st.segU) : 0.3
    const alpha = full ? 1 : 0.42

    ctx.save()
    ctx.globalAlpha = alpha
    rr(ctx, px, py, PW, PH, 8)
    ctx.fillStyle = '#0E2019'
    ctx.fill()
    ctx.strokeStyle = isActive ? sp.color : 'rgba(110,140,128,0.55)'
    ctx.lineWidth = isActive ? 1.9 : 1.1
    ctx.stroke()
    lbl(ctx, sp.title, px + 10, py + 12, { fs: 9.5, weight: 800, color: sp.color })
    if (isActive && !st.done) {
      lbl(ctx, '♪ 正在发声', px + PW - 10, py + 12, { fs: 8.2, weight: 700, color: 'rgba(235,255,245,0.9)', align: 'right' })
    }

    /* 波形框 */
    const wx = px + 8
    const wy = py + 22
    const ww = 178
    const wh = 62
    rr(ctx, wx, wy, ww, wh, 4)
    ctx.fillStyle = 'rgba(0,0,0,0.34)'
    ctx.fill()
    drawGrid(ctx, wx, wy, ww, wh, 6, 2, 'rgba(110,220,160,0.16)')
    drawTrace(
      ctx, wx, wy, ww, wh,
      u => waveSample(sp.key, Math.PI * 2 * 440 * (u * 0.0046) - tt * 1.1),
      20 * grow,
      { color: sp.color, lw: 2, n: 260 },
    )

    /* 频谱框 */
    const hx = px + 192
    const hy = py + 22
    const hw = 90
    const hh = 62
    rr(ctx, hx, hy, hw, hh, 4)
    ctx.fillStyle = 'rgba(0,0,0,0.34)'
    ctx.fill()
    const hs = harmonics(sp.key, 7)
    const bw = 7
    const gap = 3.6
    const total = hs.length * bw + (hs.length - 1) * gap
    const startX = hx + (hw - total) / 2
    const baseY = hy + 54
    const maxH = 40
    for (let k = 0; k < hs.length; k++) {
      const hAmp = hs[k].amp * grow
      const bx = startX + k * (bw + gap)
      const bh = hAmp * maxH
      if (bh > 0.8) {
        rr(ctx, bx, baseY - bh, bw, bh, 1.5)
        ctx.fillStyle = sp.color
        ctx.fill()
      } else {
        ctx.fillStyle = 'rgba(180,220,200,0.35)'
        ctx.fillRect(bx, baseY - 1, bw, 1.2)
      }
      lbl(ctx, String(hs[k].n), bx + bw / 2, baseY + 5.5 + 1.5, { fs: 6, weight: 600, color: 'rgba(200,255,225,0.72)', align: 'center' })
    }
    ctx.restore()
  })

  lbl(ctx, '同 f = 440 Hz、同振幅：波形不同 → 音色不同（由发声体的材料、结构决定）', 0, 82, {
    fs: 10.2, weight: 800, color: '#37474F', align: 'center',
  })
  lbl(ctx, '频谱：基频相同、谐波成分不同 → 音色不同；音叉发出的声音近似只有基频的“纯音”', 0, 98, {
    fs: 9.3, weight: 600, color: '#607D8B', align: 'center',
  })
  tagRight(ctx, 300, -166, '同频率 · 同振幅 · 只改变波形', {
    bg: '#F3E5F5', stroke: '#CE93D8', color: '#6A1B9A', fs: 9.6, h: 19,
  })
}

function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F7FAFD'
  ctx.fillRect(0, 0, W, H)

  ctx.save()
  ctx.translate(W / 2, H / 2)

  const lx = -Math.max(310, W / 2 + 10)
  const rx = Math.max(310, W / 2 + 10)
  const top = -Math.max(190, H / 2 + 10)
  const bot = Math.max(190, H / 2 + 10)
  const wall = ctx.createLinearGradient(0, top, 0, 118)
  wall.addColorStop(0, '#FAFCFE')
  wall.addColorStop(1, '#EDF4F8')
  ctx.fillStyle = wall
  ctx.fillRect(lx, top, rx - lx, 118 - top)
  const desk = ctx.createLinearGradient(0, 118, 0, bot)
  desk.addColorStop(0, '#DCEAF1')
  desk.addColorStop(1, '#C9DFEA')
  ctx.fillStyle = desk
  ctx.fillRect(lx, 118, rx - lx, bot - 118)
  ctx.beginPath()
  ctx.moveTo(lx, 118)
  ctx.lineTo(rx, 118)
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = 2
  ctx.stroke()

  /* 标题与步骤标签 */
  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('声波可视化与发声 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStepVisualize(ctx, st)
  else if (step === 1) drawStepPitch(ctx, st)
  else if (step === 2) drawStepLoudness(ctx, st)
  else drawStepTimbre(ctx, st)

  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 28)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: 10.5,
  })

  ctx.restore()
}

/* ================= React 组件 ================= */

export default function SoundWaveScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createWaveTone()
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
    const R = { W: 0, H: 0, k: 1 }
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
      drawScene(ctx, R, st, s.step)

      /* 与画面同步的音效（只有点过演示按钮 unlock 后才会真正发声） */
      const tone = toneRef.current
      if (tone) {
        const tn = st.tone
        if (tn && tn.amp > 0.004) {
          tone.setMain(tn.type, tn.freq, tn.amp)
          tone.setSecond(440, 0)
        } else {
          tone.stop()
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${Math.round(st.waveGrow * 20)}|${Math.round((st.growA || 0) * 20)}|${Math.round((st.growB || 0) * 20)}|${Math.round((st.soft || 0) * 20)}|${Math.round((st.hard || 0) * 20)}|${st.idx ?? -9}|${Math.round((st.segU || 0) * 20)}`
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
    }
    getTone().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 让扬声器发声，看示波器波形',
    '▶ 依次听 261.6 Hz 与 523.3 Hz',
    '▶ 先轻敲、再重敲（听响度变化）',
    '▶ 依次播放四种波形（听音色）',
  ]
  const PRIMARY_RUN = [
    '发声 → 传声 → 显示波形中…',
    '先低音 do、再高音 do…',
    '轻敲 → 重敲，对比振幅…',
    '依次播放正弦 / 方波 / 三角 / 锯齿…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['声源', st.hit ? '扬声器振动中' : '未发声', st.hit ? '#EF6C00' : '#78909C'],
      ['示波器', st.hit ? '正弦波 440 Hz' : '只有一条直线', st.hit ? '#2E7D32' : '#78909C'],
      ['转换', '声 → 电 → 波形', '#1565C0'],
    ]
    : step === 1
      ? [
        ['A 频率', '261.6 Hz · 3.82 ms', st.activeA ? '#1565C0' : '#78909C'],
        ['B 频率', '523.3 Hz · 1.91 ms', st.activeB ? '#D84315' : '#78909C'],
        ['结论', 'f 高 → 音调高', '#6A1B9A'],
      ]
      : step === 2
        ? [
          ['轻敲振幅', st.soft > 0.12 ? '小' : '—', st.soft > 0.12 && st.hard < 0.06 ? '#1565C0' : '#78909C'],
          ['重敲振幅', st.hard > 0.1 ? '大' : '—', st.hard > 0.1 ? '#D84315' : '#78909C'],
          ['音调', '相同（440 Hz）', '#2E7D32'],
        ]
        : [
          ['频率', '都是 440 Hz', '#2E7D32'],
          ['振幅', '相同', '#2E7D32'],
          ['音色', '由波形决定', '#6A1B9A'],
        ]

  const footNote = step === 0
    ? '示波器横轴时间、纵轴振幅（电压）：话筒 + 示波器把声振动显示出来'
    : step === 1
      ? 'T = 1/f，λ = v/f（v = 340 m/s）；人耳听觉范围 20 Hz~20 000 Hz'
      : step === 2
        ? '响度由振幅决定，还与距声源远近有关（本实验两次距离相同）'
        : '同频率、同振幅比较：波形不同 = 谐波成分不同 → 音色不同'

  if (tab === 2) {
    return (
      <SceneShell
        title="声波可视化与发声"
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbSoundWaveLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title="声波可视化与发声"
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
                <div style={styles.panelTitle}>📈 声波可视化与发声</div>
                <div style={styles.panelSub}>示波器看波形 · 频率→音调 · 振幅→响度 · 波形→音色</div>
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