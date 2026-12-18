import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundEchoLab from './NbSoundEchoLab'
import { chip } from './brownianRig'
import {
  V_SEA, echoTime, echoDistance, sonarDepth,
} from './soundEchoModel'
import { createEchoTone } from './echoTone'

/**
 * SoundEchoScene — 「回声与声测距」（人教版八年级上册 第二章 第5节 声的利用）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 回声的产生：山崖前喊话，声波 68 m 去、68 m 回（0.4 s），再次听到的声音叫回声
 *   ② 17 m 的由来：10 m 时 Δt≈0.06 s < 0.1 s → 混在一起（原声加强）；34 m 时 Δt=0.2 s ≥ 0.1 s → 听到回声
 *      → 人耳分辨界限 0.1 s → 空气中 s ≥ vt/2 = 340×0.1÷2 = 17 m
 *   ③ 回声测距：对着山崖喊，停表 0.80 s → s′ = vt = 272 m → s = s′/2 = 136 m，公式 s = vt/2
 *   ④ 回声的利用与防治：声呐测海深 h = 1500×4÷2 = 3000 m；礼堂硬墙混响 → 吸音板吸收声波，回声减弱
 *
 * Tab2 自己动手：NbSoundEchoLab（超声测距模块 HC-SR04 + 刻度尺 + 挡板 + 示波器，1:1 写实实验台）。
 * 物理口径统一在 soundEchoModel.js；音效统一在 echoTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const DUR = [5.2, 6.0, 6.4, 5.6]

const STEPS = [
  { short: '① 回声的产生', name: '① 回声的产生：声音遇到障碍物反射回来' },
  { short: '② 17 m 的由来', name: '② 听不到回声？0.1 s 与 17 m 的界限' },
  { short: '③ 回声测距', name: '③ 回声测距：s = vt / 2' },
  { short: '④ 利用与防治', name: '④ 回声的利用（声呐）与混响的防治' },
]

const STEP_GUIDE = {
  0: [
    '在山崖前喊一声“喂——”，观察声波从嘴里发出后向哪边传播（去程）。',
    '声波碰到山崖（障碍物）后被反射回来，向声源方向返回（回程）。',
    '声波回到耳朵时再次被听到——这个被反射回来的声音就是回声。',
    '想一想：声音走的路程是多少？（去程 68 m + 回程 68 m = 136 m，共 0.4 s）',
    '结论：声音在传播过程中遇到障碍物会被反射回来，反射回来的声音叫回声。',
  ],
  1: [
    '先看近处（离墙 10 m）：对着墙喊一声，看时间轴——回声只比原声晚约 0.06 s。',
    '0.06 s 小于 0.1 s，人耳来不及把回声和原声分开，回声与原声混在一起，听起来只是声音更响（原声加强）。',
    '再看远处（离山崖 34 m）：回声比原声晚 0.2 s，大于 0.1 s，能清楚听到两次声音——这才叫听到了回声。',
    '推导：人耳区分原声与回声的界限 Δt = 0.1 s，在空气中 s = vt/2 = 340×0.1÷2 = 17 m。',
    '结论：离障碍物不到 17 m 时听不到回声（原声加强）；至少 17 m 才能把回声与原声分开。',
  ],
  2: [
    '对着山崖喊一声，同时按下停表；听到回声时停表，读得 t = 0.80 s。',
    '先求声音往返的总路程：s′ = vt = 340 m/s × 0.80 s = 272 m。',
    '因为声音是“去 + 回”走了两趟，所以人到山崖的距离 s = s′ ÷ 2 = 136 m。',
    '写出回声测距公式：s = vt / 2（t 是声音从发出到听到回声的往返时间）。',
    '注意：公式里的“÷2”不能漏；v 要用声音在该介质中的速度，t 要用停表测得的时间。',
  ],
  3: [
    '看左图：声呐从海面向海底发出超声波，遇到海底反射回来，经过 t = 4.0 s 收到回波。',
    '已知海水中声速 v = 1500 m/s，h = vt/2 = 1500×4.0÷2 = 3000 m（声呐测深、回声定位）。',
    '看右图：礼堂里光滑坚硬的墙壁会多次反射声波，回声拖尾（混响）让人听不清。',
    '在墙面、地面铺吸音板、软包、厚窗帘等松软多孔材料，吸收声波，回声减弱，听起来就清晰了。',
    '结论：回声既能被利用（声呐、超声探伤、回声定位），也需要防治（吸音材料减弱混响）。',
  ],
}

const STEP_NOTES = {
  0: [
    '回声：声音在传播过程中遇到障碍物被反射回来，再次被听到的声音；听到回声说明声音可以传递信息（回声定位）。',
    '本步示意图里山崖 68 m、声波往返 136 m 实际只需 0.4 s，动画为了看清过程已放慢，不是真实时间比例。',
    '回声与原声是同一个声音（频率、音色相同），只是到达人耳的时间不同、通常听到的回声更弱（声波在传播中被吸收）。',
    '只有声音遇到较大的障碍物（山崖、大楼、高墙）才容易形成明显的回声。',
  ],
  1: [
    '人耳分清原声和回声的时间界限约 0.1 s：回声比原声晚到 0.1 s 以上才能听出两次声音。',
    '在 15 ℃ 空气中，s = vt/2 = 340 m/s × 0.1 s ÷ 2 = 17 m；其他介质声速不同，17 m 只针对空气。',
    '在教室里说话听不到回声，是因为教室长度远小于 17 m，回声和原声混在一起，使原声加强（不是没有反射）。',
    '“原声加强”是回声与原声叠加的结果；本步声效把远处回声夸张放慢以便听出两次，实际 0.2 s 很短。',
  ],
  2: [
    '回声测距时，t 必须是声音“去 + 回”的往返时间，从发出声音开始计时，到听到回声停止计时。',
    '公式 s = vt/2 中除以 2 的原因：声音走了一个来回，路程是距离的 2 倍；漏掉 ÷2 会把距离算成 2 倍。',
    '本步用 15 ℃ 空气中声速 340 m/s；声速与介质种类和温度有关，温度变化时声速会略微变化。',
    '测量时声源要正对障碍物，且中间不能有其他障碍物遮挡，否则测出的距离不准或收不到回声。',
  ],
  3: [
    '声呐利用的是超声波（频率高于 20000 Hz），人耳听不到；超声波在海水中的速度约 1500 m/s（约值）。',
    '公式同样是 h = vt/2；若题目给“声呐发出信号后经过 t 收到回波”，t 就是往返时间，要除以 2。',
    '吸音材料的特征是松软、多孔（海绵、软包、厚窗帘、地毯），声波在其中不断反射被消耗，回声明显减弱。',
    '光滑、坚硬的表面（混凝土墙、瓷砖、玻璃）容易反射声波，回声强、混响长；教室后排听不清往往就是这个原因。',
  ],
}

const CONCLUSION = {
  0: '声音在传播过程中遇到障碍物会被反射回来，再次被听到的声音叫回声。回声与原声是同一个声音，回声走的路程是声源到障碍物距离的 2 倍。',
  1: '人耳能分清原声与回声的条件：回声比原声晚到 0.1 s 以上。在 15 ℃ 空气中对应离障碍物至少 s = vt/2 = 340×0.1÷2 = 17 m；距离不足 17 m 时回声与原声混在一起，使原声加强。',
  2: '回声测距公式：s = vt/2。t 是从发出声音到听到回声的时间（往返时间），除以 2 是因为声音走了去、回两趟。例：340 m/s × 0.8 s ÷ 2 = 136 m。',
  3: '回声的利用：声呐测海底深度（h = vt/2）、超声波探伤、回声定位（蝙蝠、海豚）。回声的防治：礼堂、教室、录音棚用松软多孔的吸音材料吸收声波，减弱回声与混响。',
}

const LESSON = {
  purpose: '声音遇到障碍物会怎样？离障碍物多远才能把回声和原声分开？怎样用回声测距离？回声有哪些利用和危害？',
  principle: '声音在传播过程中遇到障碍物会被反射回来，再次被听到的声音叫回声。人耳能分清原声与回声的条件是回声比原声晚到 0.1 s 以上，在 15 ℃ 空气中对应离障碍物至少 s = vt/2 = 340 m/s × 0.1 s ÷ 2 = 17 m；不足 17 m 时回声与原声混在一起使原声加强。回声测距：s = vt/2（t 为往返时间）。声音在海水中的速度约 1500 m/s，空气中 340 m/s。松软多孔的吸音材料能吸收声波、减弱回声。',
  apparatus: '演示用 喊话的人、山崖（障碍物）、停表、声呐与轮船、吸音板；动手用 超声波测距模块（HC-SR04，约 45×20×15 mm）、60 cm 刻度尺、挡板（约 10×12 cm）、示波器。',
}

const HANDS_ON = {
  task: '在右侧器材台按顺序点卡片装好「刻度尺 → 超声测距模块 → 挡板 → 示波器」，然后：① 点「▶ 开始测距」，按住挡板沿刻度尺左右拖动（或拖右侧滑块），改变到模块的距离 s；② 看示波器上 Echo 高电平的宽度 Δt，对照右侧算式 s = v·Δt/2，比较模块测出的距离与刻度尺读数；③ 在 10~50 cm 之间试几个不同位置，记录 Δt 和测得距离；④ 把挡板换成「软海绵」，看回波还能不能回来、模块还能不能测出距离，再说出回声强弱与障碍物表面的关系。',
  apparatus: '超声波测距模块 HC-SR04（电路板约 45×20 mm，两只 Ø16 mm 压电换能器：T 发射、R 接收，引脚 VCC/Trig/Echo/GND）、刻度尺（长 60 cm，0 点在模块发射面）、挡板（木板约 10×12 cm，厚 15 mm；可换成松软多孔的海绵）、示波器（显示 Trig 触发脉冲与 Echo 回波脉宽）。画布内 1 cm = 10 px，距离全程 1:1；测距范围 10~50 cm。',
  tips: '按顺序装配（顺序不对会提示）；先点「▶ 开始测距」再拖动挡板；示波器时间轴 0.5 ms/格，Echo 高电平的持续时间就是超声波的往返时间 Δt；模块示数是按 v = 340 m/s 计算的理论值（忽略电路延时），与刻度尺读数对照；软海绵松软多孔会吸收声波，回波太弱收不到——所以海绵、软包能减弱回声；超声波人耳听不到，界面里的“嘀”声只是提示音。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = u => {
  const x = clamp01(u)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
const S0 = { T_SHOUT: 0.25, T_HIT: 1.55, T_BACK: 2.85, END: 4.8 }
const S1 = { T_NEAR: 0.25, T_FAR: 2.75, T_BADGE_A: 1.5, T_BADGE_B: 4.2, T_BOTH: 5.5 }
const S2 = { T_SHOUT: 0.3, T_OUT_END: 1.55, T_BACK_END: 2.85, T_LINE_A: 3.1, T_LINE_B: 4.05, T_LINE_C: 4.95, T_STOP: 0.8 }
const S3 = { T_SONAR: 0.35, T_UP_END: 1.95, T_MIX: 2.35, T_ABSORB: 3.6, T_END: 5.4 }

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur), events: [] }

  if (step === 0) {
    const stage = tt < S0.T_SHOUT ? -1 : tt < S0.T_HIT ? 0 : tt < S0.T_BACK ? 1 : tt >= S0.T_BACK ? 2 : -1
    const goU = clamp01((tt - S0.T_SHOUT) / (S0.T_HIT - S0.T_SHOUT))
    const backU = clamp01((tt - S0.T_HIT) / (S0.T_BACK - S0.T_HIT))
    const hitFlash = tt >= S0.T_HIT && tt < S0.T_HIT + 0.35 ? 1 - (tt - S0.T_HIT) / 0.35 : 0
    const events = run ? [
      { id: 'shout', t: S0.T_SHOUT, kind: 'shout', level: 0.85 },
      { id: 'echo', t: S0.T_BACK, kind: 'shout', echo: true, level: 0.85 },
    ] : []
    return { ...base, stage, goU, backU, hitFlash, events }
  }

  if (step === 1) {
    const showA = tt >= S1.T_NEAR
    const showB = tt >= S1.T_FAR
    const activeB = showB
    const pA = clamp01((tt - S1.T_NEAR) / 0.5)
    const pB = clamp01((tt - S1.T_FAR) / 0.7)
    const pulse1A = ease(clamp01((tt - 0.5) / 0.25))
    const pulse2A = ease(clamp01((tt - 1.05) / 0.3))
    const badgeA = tt >= S1.T_BADGE_A
    const pulse1B = ease(clamp01((tt - 3.05) / 0.25))
    const pulse2B = ease(clamp01((tt - 3.7) / 0.3))
    const bracketB = ease(clamp01((tt - 4.15) / 0.3))
    const badgeB = tt >= S1.T_BADGE_B
    const both = tt >= S1.T_BOTH
    const events = run ? [
      { id: 'shoutA', t: S1.T_NEAR + 0.1, kind: 'shout', level: 0.8 },
      { id: 'echoA', t: S1.T_NEAR + 0.1 + echoTime(10), kind: 'shout', echo: true, level: 0.8, dur: 0.16 },
      { id: 'shoutB', t: S1.T_FAR + 0.1, kind: 'shout', level: 0.8 },
      { id: 'echoB', t: S1.T_FAR + 0.1 + 0.22, kind: 'shout', echo: true, level: 0.8, dur: 0.2 },
    ] : []
    return {
      ...base, showA, showB, activeB, pA, pB, pulse1A, pulse2A, badgeA,
      pulse1B, pulse2B, bracketB, badgeB, both, events,
    }
  }

  if (step === 2) {
    let stage = 0
    if (tt >= S2.T_SHOUT && tt < S2.T_OUT_END) stage = 1
    else if (tt >= S2.T_OUT_END && tt < S2.T_BACK_END) stage = 2
    else if (tt >= S2.T_BACK_END && tt < S2.T_LINE_A) stage = 3
    else if (tt >= S2.T_LINE_A) stage = 4
    const goU = clamp01((tt - S2.T_SHOUT) / (S2.T_OUT_END - S2.T_SHOUT))
    const backU = clamp01((tt - S2.T_OUT_END) / (S2.T_BACK_END - S2.T_OUT_END))
    const stopT = tt < S2.T_SHOUT ? 0 : tt >= S2.T_BACK_END ? S2.T_STOP : S2.T_STOP * clamp01((tt - S2.T_SHOUT) / (S2.T_BACK_END - S2.T_SHOUT))
    const lineA = tt >= S2.T_LINE_A
    const lineB = tt >= S2.T_LINE_B
    const lineC = tt >= S2.T_LINE_C
    const events = run ? [
      { id: 'shout', t: S2.T_SHOUT, kind: 'shout', level: 0.85 },
      { id: 'echo', t: S2.T_BACK_END, kind: 'shout', echo: true, level: 0.85 },
    ] : []
    return { ...base, stage, goU, backU, stopT, lineA, lineB, lineC, events }
  }

  /* step 3：声呐测深 + 混响与吸音 */
  const downU = clamp01((tt - S3.T_SONAR) / (S3.T_UP_END - S3.T_SONAR - 0.8))
  const upU = clamp01((tt - (S3.T_SONAR + 0.8)) / 0.8)
  const sonarDone = tt >= S3.T_UP_END
  const mixOn = tt >= S3.T_MIX
  const absorbed = tt >= S3.T_ABSORB
  const absorbU = ease(clamp01((tt - S3.T_ABSORB) / 0.4))
  const events = run ? [
    { id: 'ping', t: S3.T_SONAR, kind: 'ping', freq: 1000, level: 0.5 },
    { id: 'pingEcho', t: S3.T_SONAR + 0.8, kind: 'ping', freq: 1000, echo: true, level: 0.5 },
    { id: 'shoutMix', t: S3.T_MIX + 0.05, kind: 'shout', level: 0.75 },
    { id: 'reverb1', t: S3.T_MIX + 0.17, kind: 'shout', echo: true, level: 0.75, dur: 0.15 },
    { id: 'reverb2', t: S3.T_MIX + 0.29, kind: 'shout', echo: true, level: 0.75, dur: 0.15 },
    { id: 'shoutClean', t: S3.T_ABSORB + 0.05, kind: 'shout', level: 0.7 },
  ] : []
  return { ...base, downU, upU, sonarDone, mixOn, absorbed, absorbU, events }
}

function summaryText(step, st) {
  if (step === 0) {
    if (st.stage < 0) return '先听一声喊话：声音向山崖传播，遇到障碍物会怎样？'
    if (st.stage === 0) return '去程：声波从声源向山崖传播（68 m）…'
    if (st.stage === 1) return '回程：声波碰到山崖被反射回来，正在返回声源…'
    return '听到回声：声音遇到障碍物被反射回来，再次被听到的声音叫回声'
  }
  if (step === 1) {
    if (!st.showA) return '两种距离比一比：离墙 10 m 和离山崖 34 m，哪种能听出回声？'
    if (!st.showB) return '离墙 10 m：Δt ≈ 0.06 s ＜ 0.1 s，回声与原声混在一起 → 听不出两次，原声加强'
    if (!st.badgeB) return '离山崖 34 m：回声比原声晚到 0.2 s，正在返回…'
    return 'Δt ≥ 0.1 s 才能分清原声和回声 → 空气中 s ≥ vt/2 = 340×0.1÷2 = 17 m'
  }
  if (step === 2) {
    if (st.stage === 0) return '对着山崖喊一声，听到回声时停表——测的是“往返时间”'
    if (st.stage === 1) return '声音向山崖传播（去程）…'
    if (st.stage === 2) return '声音被山崖反射回来（回程）… 听到回声！停表 t = 0.80 s'
    if (st.stage === 3) return 't = 0.80 s：往返路程 s′ = vt = 340 m/s × 0.80 s = 272 m'
    if (!st.lineB) return '声音走了去、回两趟：s = s′ ÷ 2 = 272 m ÷ 2 = 136 m'
    if (!st.lineC) return '人到山崖的距离 s = 136 m：记得把往返路程除以 2'
    return '回声测距公式：s = vt / 2（t 是声音从发出到听到回声的往返时间）'
  }
  if (!st.sonarDone) return '声呐向海底发出超声波，遇到海底反射回来…'
  if (!st.mixOn) return `声呐收到回波：h = vt/2 = ${V_SEA} m/s × 4.0 s ÷ 2 = ${sonarDepth(4.0)} m`
  if (!st.absorbed) return '礼堂光滑硬墙：声波多次反射 → 回声拖尾（混响），听起来嘈杂、听不清'
  return '贴吸音板（松软多孔）：吸收声波 → 回声减弱，听得清了'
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

/** 墨线手绘小人（站立，右侧脸） */
function drawPerson(ctx, x, feetY, { s = 1, shout = false, arm = 'wave' } = {}) {
  ctx.save()
  ctx.translate(x, feetY)
  ctx.scale(s, s)
  ctx.strokeStyle = INK
  ctx.fillStyle = '#FFF6E4'
  ctx.lineWidth = 2.4
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  /* 腿 */
  ctx.beginPath()
  ctx.moveTo(-2, -24)
  ctx.lineTo(-8, 0)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(3, -24)
  ctx.lineTo(10, 0)
  ctx.stroke()
  /* 脚 */
  ctx.beginPath()
  ctx.moveTo(-12, 1)
  ctx.lineTo(-5, 1)
  ctx.moveTo(8, 1)
  ctx.lineTo(15, 1)
  ctx.stroke()
  /* 身体（梯形马甲） */
  ctx.beginPath()
  ctx.moveTo(-10, -50)
  ctx.lineTo(10, -50)
  ctx.lineTo(8, -23)
  ctx.lineTo(-8, -23)
  ctx.closePath()
  const bg = ctx.createLinearGradient(0, -50, 0, -23)
  bg.addColorStop(0, '#FFE7C2')
  bg.addColorStop(1, '#FFD59A')
  ctx.fillStyle = bg
  ctx.fill()
  ctx.stroke()
  /* 左臂 */
  ctx.beginPath()
  ctx.moveTo(-9, -46)
  ctx.lineTo(-20, -30)
  ctx.stroke()
  /* 右臂（举手喊话） */
  if (arm === 'wave') {
    ctx.beginPath()
    ctx.moveTo(9, -46)
    ctx.lineTo(21, -55)
    ctx.lineTo(25, -66)
    ctx.stroke()
    /* 手 */
    ctx.beginPath()
    ctx.arc(25, -67, 3, 0, Math.PI * 2)
    ctx.fillStyle = '#FFE7C2'
    ctx.fill()
    ctx.stroke()
  } else {
    ctx.beginPath()
    ctx.moveTo(9, -46)
    ctx.lineTo(18, -32)
    ctx.stroke()
  }
  /* 头 */
  ctx.beginPath()
  ctx.arc(2, -63, 12, 0, Math.PI * 2)
  ctx.fillStyle = '#FFF1DC'
  ctx.fill()
  ctx.stroke()
  /* 头发 */
  ctx.beginPath()
  ctx.arc(0, -67, 11.5, Math.PI * 1.02, Math.PI * 1.86)
  ctx.strokeStyle = INK
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.lineWidth = 2.4
  /* 眼睛与嘴（朝右） */
  ctx.fillStyle = INK
  ctx.beginPath()
  ctx.arc(8, -65, 1.5, 0, Math.PI * 2)
  ctx.fill()
  if (shout) {
    ctx.beginPath()
    ctx.ellipse(11, -58.5, 2.6, 3.4, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#7A3B2E'
    ctx.fill()
  } else {
    ctx.beginPath()
    ctx.moveTo(7.5, -58)
    ctx.quadraticCurveTo(10, -56.5, 12, -58)
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.lineWidth = 2.4
  }
  ctx.restore()
}

/** 墨线山崖（右侧），faceX 为崖面（被声波照到的那一面），底 y=feetY，顶 y=topY */
function drawCliff(ctx, faceX, topY, feetY, { rightX = 304 } = {}) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(faceX, feetY)
  ctx.lineTo(faceX + 2, topY + 46)
  ctx.lineTo(faceX + 12, topY + 30)
  ctx.lineTo(faceX + 20, topY + 4)
  ctx.lineTo(faceX + 36, topY - 8)
  ctx.lineTo(faceX + 52, topY + 6)
  ctx.lineTo(faceX + 70, topY - 2)
  ctx.lineTo(faceX + 88, topY + 14)
  ctx.lineTo(rightX, topY + 22)
  ctx.lineTo(rightX + 8, feetY)
  ctx.closePath()
  const g = ctx.createLinearGradient(faceX, topY, rightX, feetY)
  g.addColorStop(0, '#DCE3E7')
  g.addColorStop(1, '#B9C5CC')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 2.2
  ctx.lineJoin = 'round'
  ctx.stroke()
  /* 崖面亮边 */
  ctx.beginPath()
  ctx.moveTo(faceX + 6, feetY - 6)
  ctx.lineTo(faceX + 7, topY + 50)
  ctx.strokeStyle = 'rgba(255,255,255,0.7)'
  ctx.lineWidth = 3
  ctx.stroke()
  /* 岩石纹理短线 */
  ctx.strokeStyle = 'rgba(47,42,38,0.45)'
  ctx.lineWidth = 1.3
  const tex = [
    [faceX + 18, topY + 66, faceX + 34, topY + 60],
    [faceX + 44, topY + 92, faceX + 66, topY + 86],
    [faceX + 26, topY + 122, faceX + 46, topY + 116],
    [faceX + 56, topY + 44, faceX + 72, topY + 38],
    [faceX + 20, topY + 158, faceX + 38, topY + 150],
    [faceX + 48, topY + 148, faceX + 64, topY + 142],
  ]
  for (const [x1, y1, x2, y2] of tex) {
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(x2, y2)
    ctx.stroke()
  }
  ctx.restore()
}

/** 墨线地面 */
function drawGround(ctx, y) {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-304, y)
  ctx.lineTo(304, y)
  ctx.strokeStyle = 'rgba(47,42,38,0.55)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.strokeStyle = 'rgba(120,144,156,0.3)'
  ctx.lineWidth = 1
  for (let x = -290; x < 300; x += 26) {
    ctx.beginPath()
    ctx.moveTo(x, y + 6)
    ctx.lineTo(x + 12, y + 6)
    ctx.stroke()
  }
  ctx.restore()
}

/** 声波弧（朝右 dir=1 或朝左 dir=-1），从 (cx,cy) 出发，半径 r 的弧 */
function waveArc(ctx, cx, cy, r, dir, color, alpha, { spread = 0.32, lw = 2.4 } = {}) {
  if (r <= 4 || alpha <= 0.01) return
  ctx.save()
  ctx.beginPath()
  if (dir > 0) ctx.arc(cx, cy, r, -spread, spread)
  else ctx.arc(cx, cy, r, Math.PI - spread, Math.PI + spread)
  ctx.strokeStyle = color
  ctx.globalAlpha = alpha
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.stroke()
  ctx.restore()
}

/** 双向距离标注：从 x1 到 x2，位于 y（箭头 + 中间文字） */
function dimArrow(ctx, x1, x2, y, text, { color = INK, fs = 10.5, bg = '#F7FAFD' } = {}) {
  const a = Math.min(x1, x2)
  const b = Math.max(x1, x2)
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(a, y)
  ctx.lineTo(b, y)
  ctx.stroke()
  /* 端竖线 */
  for (const x of [a, b]) {
    ctx.beginPath()
    ctx.moveTo(x, y - 5)
    ctx.lineTo(x, y + 5)
    ctx.stroke()
  }
  /* 箭头 */
  ctx.beginPath()
  ctx.moveTo(a, y)
  ctx.lineTo(a + 6, y - 3)
  ctx.lineTo(a + 6, y + 3)
  ctx.closePath()
  ctx.fill()
  ctx.beginPath()
  ctx.moveTo(b, y)
  ctx.lineTo(b - 6, y - 3)
  ctx.lineTo(b - 6, y + 3)
  ctx.closePath()
  ctx.fill()
  /* 文字底衬 */
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width + 12
  const mx = (a + b) / 2
  ctx.fillStyle = bg
  rr(ctx, mx - tw / 2, y - 9, tw, 18, 4)
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, mx, y + 0.5)
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 回声的产生
 * ============================================================ */
function drawStep0(ctx, st) {
  const GY = 88
  const FX = 200
  const PX = -242
  const PY = 36
  const D = FX - PX
  drawGround(ctx, GY)
  drawCliff(ctx, FX, -110, GY)

  /* 人（喊话） */
  drawPerson(ctx, -262, GY, { shout: st.stage >= 0, arm: 'wave' })
  /* “喂——” */
  const shoutOn = st.stage >= 0
  const shake = st.stage === 0 ? Math.sin(st.time * 30) * 1.2 : 0
  lbl(ctx, '喂——', -292 + shake, 6, { fs: 17, weight: 800, color: shoutOn ? '#1565C0' : 'rgba(120,144,156,0.55)' })
  /* 声源 / 障碍物标签 */
  lbl(ctx, '声源（喊话）', -262, -122, { fs: 10, weight: 800, color: '#37474F', align: 'center' })
  lbl(ctx, '障碍物（山崖）', FX + 52, -124, { fs: 10, weight: 800, color: '#37474F', align: 'center' })

  /* 去程波（蓝） */
  if (st.stage === 0) {
    for (let k = 0; k < 4; k++) {
      const r = st.goU * D - k * 30
      if (r > 6 && r < D - 2) waveArc(ctx, PX, PY, r, 1, '#1E88E5', 0.85 * (1 - 0.14 * k))
    }
  }
  /* 打在山崖上的闪光 */
  if (st.hitFlash > 0) {
    ctx.save()
    ctx.globalAlpha = st.hitFlash
    ctx.strokeStyle = '#FB8C00'
    ctx.lineWidth = 2.4
    ctx.lineCap = 'round'
    for (let i = 0; i < 7; i++) {
      const a = Math.PI * 0.62 + i * (Math.PI * 0.26 / 6)
      const r1 = 10 + (1 - st.hitFlash) * 16
      const r2 = r1 + 11
      ctx.beginPath()
      ctx.moveTo(FX + Math.cos(a) * r1, PY + Math.sin(a) * r1)
      ctx.lineTo(FX + Math.cos(a) * r2, PY + Math.sin(a) * r2)
      ctx.stroke()
    }
    ctx.restore()
  }
  /* 回程波（橙） */
  if (st.stage === 1) {
    for (let k = 0; k < 4; k++) {
      const r = st.backU * D - k * 30
      if (r > 6 && r < D - 2) waveArc(ctx, FX, PY, r, -1, '#FB8C00', 0.88 * (1 - 0.14 * k))
    }
  }
  /* 听到回声 */
  if (st.stage === 2) {
    waveArc(ctx, -262, 40, 20, -1, '#2E7D32', 0.9, { spread: 0.5, lw: 2.6 })
    waveArc(ctx, -262, 40, 30, -1, '#2E7D32', 0.55, { spread: 0.5, lw: 2.4 })
    tag(ctx, -300, -26, '听到回声！', { bg: '#E8F5E9', stroke: '#66BB6A', color: '#2E7D32', fs: 10, h: 21, padX: 9 })
  }

  /* 距离标注 */
  dimArrow(ctx, PX, FX, 102, 's = 68 m（示意）', { color: '#37474F', fs: 10 })

  /* 底部两行说明 */
  lbl(ctx, '声音在传播中遇到障碍物会被反射回来，再次被听到的声音叫回声', 0, 122, { fs: 11, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '68 m 山崖：声波往返 136 m 需要 0.4 s（动画时间为减慢示意，非真实时间比例）', 0, 138, { fs: 9.2, color: '#607D8B', align: 'center', weight: 600 })
}

/* ============================================================
 * 步骤 ② 17 m 的由来：10 m vs 34 m
 * ============================================================ */
function drawMiniTimeline(ctx, cx, top, { echoT, opacity = 1, pulse1 = 1, pulse2 = 0, bracket = 0, mixed = false }) {
  /* 时间轴：0 → 0.30 s 映射到 250 px */
  const tx0 = cx + 18
  const tx1 = cx + 268
  const ty = top + 132
  const px = t => tx0 + (t / 0.30) * (tx1 - tx0)
  ctx.save()
  ctx.globalAlpha = opacity
  /* 轴线 */
  ctx.strokeStyle = 'rgba(47,42,38,0.55)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(tx0 - 6, ty)
  ctx.lineTo(tx1 + 6, ty)
  ctx.stroke()
  /* 时间刻度 */
  for (const [t, txt, col, wt] of [[0, '0', '#607D8B', 700], [0.1, '0.1', '#6A1B9A', 800], [0.2, '0.2', '#607D8B', 700], [0.3, '0.3 s', '#607D8B', 700]]) {
    const x = px(t)
    ctx.beginPath()
    ctx.moveTo(x, ty)
    ctx.lineTo(x, ty + 5)
    ctx.strokeStyle = 'rgba(47,42,38,0.55)'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, txt, t === 0.3 ? x + 2 : x, ty + 12, { fs: 7.4, color: col, weight: wt, align: t === 0.3 ? 'left' : 'center', font: MONO })
  }
  /* 0.1 s 分辨界限（紫色虚线） */
  const bx = px(0.1)
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = '#6A1B9A'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(bx, ty - 30)
  ctx.lineTo(bx, ty + 3)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '0.1 s', bx, ty - 37, { fs: 7.6, color: '#6A1B9A', weight: 800, align: 'center', font: MONO })

  /* 原声脉冲（蓝） */
  const p1h = 26 * pulse1
  if (pulse1 > 0) {
    ctx.fillStyle = '#1E88E5'
    rr(ctx, px(0) - 2.5, ty - p1h, 5, p1h, 2)
    ctx.fill()
    lbl(ctx, '原声', px(0), ty - 33, { fs: 7.8, color: '#1565C0', weight: 800, align: 'center' })
  }
  /* 回声脉冲（橙） */
  if (pulse2 > 0) {
    const ex = px(echoT)
    const h = 26 * pulse2
    if (mixed) {
      /* 紧贴原声：画一个更宽、重叠的脉冲，表示混在一起 */
      ctx.save()
      ctx.globalAlpha = opacity * 0.62
      ctx.fillStyle = '#FB8C00'
      rr(ctx, px(0) - 2.5, ty - h, (ex - px(0)) + 5, h, 2)
      ctx.fill()
      ctx.restore()
      ctx.save()
      ctx.globalAlpha = opacity * 0.5
      ctx.strokeStyle = '#E65100'
      ctx.lineWidth = 1.5
      rr(ctx, px(0) - 2.5, ty - h, (ex - px(0)) + 5, h, 2)
      ctx.stroke()
      ctx.restore()
    } else {
      ctx.fillStyle = '#FB8C00'
      rr(ctx, ex - 2.5, ty - h, 5, h, 2)
      ctx.fill()
      lbl(ctx, '回声', ex, ty - 33, { fs: 7.8, color: '#E65100', weight: 800, align: 'center' })
    }
  }
  /* 远处方括号 Δt */
  if (bracket > 0) {
    const x0 = px(0) + 4
    const x1 = px(echoT) - 4
    const yb = ty - 22
    ctx.save()
    ctx.globalAlpha = opacity * bracket
    ctx.strokeStyle = '#E65100'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(x0, yb - 4)
    ctx.lineTo(x0, yb)
    ctx.lineTo(x1, yb)
    ctx.lineTo(x1, yb - 4)
    ctx.stroke()
    ctx.restore()
    if (bracket > 0.5) {
      lbl(ctx, `Δt = ${echoT.toFixed(1)} s`, (x0 + x1) / 2 + 8, ty - 8, { fs: 8.2, color: '#E65100', weight: 800, align: 'center', font: MONO })
    }
  }
  ctx.restore()
}

function drawStep1(ctx, st) {
  const CW = 290
  const TOP = -140
  const CH = 188
  const cards = [
    {
      x: -300, active: st.showA && !st.showB, dim: st.showB && !st.both,
      title: '近处喊话：离墙 10 m', badge: '混在一起 · 听不出两次', badgeBg: '#FFEBEE', badgeSt: '#EF9A9A', badgeC: '#C62828',
      obj: 'wall', objName: '墙', echoT: 0.06, mixed: true,
      line1: 'Δt = 2×10 ÷ 340 ≈ 0.06 s ＜ 0.1 s', line2: '回声紧跟原声 → 混在一起，原声加强',
    },
    {
      x: 10, active: st.showB, dim: false,
      title: '远处喊话：离山崖 34 m', badge: '能分辨 · 听到回声', badgeBg: '#E8F5E9', badgeSt: '#A5D6A7', badgeC: '#2E7D32',
      obj: 'cliff', objName: '山崖', echoT: 0.2, mixed: false,
      line1: 'Δt = 2×34 ÷ 340 = 0.2 s ＞ 0.1 s', line2: '间隔大于 0.1 s → 先原声、后回声',
    },
  ]
  cards.forEach((c, i) => {
    const isB = i === 1
    ctx.save()
    ctx.globalAlpha = c.dim ? 0.42 : 1
    /* 卡片 */
    rr(ctx, c.x, TOP, CW, CH, 10)
    ctx.fillStyle = c.active ? (isB ? '#F4FBF4' : '#FFF9F4') : '#FBFDFE'
    ctx.fill()
    ctx.strokeStyle = c.active ? (isB ? '#66BB6A' : '#EF9A9A') : '#CFD8DC'
    ctx.lineWidth = c.active ? 2 : 1.2
    ctx.stroke()
    /* 标题 */
    lbl(ctx, c.title, c.x + 14, TOP + 16, { fs: 11, weight: 800, color: '#263238' })
    if (!st.showA || (isB && !st.showB)) {
      /* 未开始前：占位提示 */
      lbl(ctx, isB ? '稍后演示' : '准备喊话…', c.x + CW / 2, TOP + CH / 2, { fs: 10, color: '#90A4AE', align: 'center', weight: 700 })
      ctx.restore()
      return
    }
    /* 徽标 */
    const showBadge = isB ? st.badgeB : st.badgeA
    if (showBadge) {
      tagRight(ctx, c.x + CW - 10, TOP + 8, c.badge, {
        bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.4, h: 19, padX: 7,
      })
    }
    /* 小场景：人 + 墙/山崖 */
    const ey = TOP + 84
    const pX = c.x + 32
    const oX = c.x + CW - 34
    ctx.strokeStyle = 'rgba(47,42,38,0.5)'
    ctx.lineWidth = 1.6
    ctx.beginPath()
    ctx.moveTo(c.x + 10, ey)
    ctx.lineTo(c.x + CW - 10, ey)
    ctx.stroke()
    /* 小人：头 + 身体 */
    ctx.save()
    ctx.translate(pX, ey)
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, -30, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF1DC'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -23.5)
    ctx.lineTo(0, -9)
    ctx.moveTo(0, -9)
    ctx.lineTo(-5, 0)
    ctx.moveTo(0, -9)
    ctx.lineTo(5, 0)
    ctx.moveTo(0, -19)
    ctx.lineTo(8, -25)
    ctx.stroke()
    ctx.restore()
    /* 障碍物 */
    if (c.obj === 'wall') {
      rr(ctx, oX - 4, ey - 46, 9, 46, 1.5)
      ctx.fillStyle = '#B0BEC5'
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.6
      ctx.stroke()
      for (let k = 0; k < 4; k++) {
        ctx.beginPath()
        ctx.moveTo(oX - 4, ey - 38 + k * 10)
        ctx.lineTo(oX + 5, ey - 38 + k * 10)
        ctx.strokeStyle = 'rgba(47,42,38,0.35)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
    } else {
      ctx.beginPath()
      ctx.moveTo(oX - 4, ey)
      ctx.lineTo(oX - 2, ey - 44)
      ctx.lineTo(oX + 6, ey - 50)
      ctx.lineTo(oX + 14, ey - 38)
      ctx.lineTo(c.x + CW - 8, ey - 34)
      ctx.lineTo(c.x + CW - 6, ey)
      ctx.closePath()
      ctx.fillStyle = '#CFD8DC'
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.6
      ctx.stroke()
    }
    /* 声波（小弧，半径封顶不出卡） */
    const p = isB ? st.pB : st.pA
    const dx = (oX - 4) - (pX + 8)
    if (p > 0) {
      for (let k = 0; k < 3; k++) {
        const r = Math.min(p * dx, 44) - k * 12
        if (r > 3) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(pX + 8, ey - 22, r, -0.34, 0.34)
          ctx.strokeStyle = '#1E88E5'
          ctx.lineWidth = 1.8
          ctx.lineCap = 'round'
          ctx.globalAlpha = 0.8 - k * 0.15
          ctx.stroke()
          ctx.restore()
        }
      }
    }
    lbl(ctx, '10 m', (pX + oX) / 2, ey - 8, { fs: 7.6, color: '#607D8B', weight: 700, align: 'center', font: MONO })
    /* 时间轴 */
    drawMiniTimeline(ctx, c.x, TOP, {
      echoT: c.echoT, opacity: 0.96,
      pulse1: isB ? st.pulse1B : st.pulse1A,
      pulse2: isB ? st.pulse2B : st.pulse2A,
      bracket: isB ? st.bracketB : 0,
      mixed: c.mixed,
    })
    /* 卡片底部两行说明 */
    lbl(ctx, c.line1, c.x + CW / 2, TOP + CH - 25, { fs: 9, weight: 800, color: isB ? '#1B5E20' : '#B71C1C', align: 'center' })
    lbl(ctx, c.line2, c.x + CW / 2, TOP + CH - 10, { fs: 8.4, weight: 600, color: '#546E7A', align: 'center' })
    ctx.restore()
  })

  /* 底部两行说明 */
  lbl(ctx, '人耳能分清原声与回声的条件：回声比原声晚到 0.1 s 以上', 0, 100, { fs: 11, color: '#263238', align: 'center', weight: 800 })
  const hi = st.badgeB || st.both
  lbl(ctx, '在空气中：s = vt/2 = 340 m/s × 0.1 s ÷ 2 = 17 m（距离不足 17 m 时，回声与原声混在一起使原声加强）', 0, 122, {
    fs: 9.4, color: hi ? '#6A1B9A' : '#607D8B', align: 'center', weight: hi ? 800 : 600,
  })
}

/* ============================================================
 * 步骤 ③ 回声测距 s = vt/2
 * ============================================================ */
function drawStopwatch(ctx, cx, cy, t, running, stopped) {
  ctx.save()
  /* 表冠 */
  rr(ctx, cx - 5, cy - 37, 10, 8, 2)
  ctx.fillStyle = '#546E7A'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.8
  ctx.stroke()
  /* 表盘 */
  ctx.beginPath()
  ctx.arc(cx, cy, 30, 0, Math.PI * 2)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.lineWidth = 2.6
  ctx.strokeStyle = stopped ? '#2E7D32' : INK
  ctx.stroke()
  /* 刻度 */
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 24)
    ctx.lineTo(cx + Math.cos(a) * 27, cy + Math.sin(a) * 27)
    ctx.strokeStyle = 'rgba(47,42,38,0.5)'
    ctx.lineWidth = 1.3
    ctx.stroke()
  }
  /* 数字 */
  lbl(ctx, t.toFixed(2), cx, cy - 4, { fs: 15, weight: 800, color: stopped ? '#2E7D32' : '#1565C0', align: 'center', font: MONO })
  lbl(ctx, 's', cx, cy + 12, { fs: 8.5, weight: 800, color: '#607D8B', align: 'center', font: MONO })
  /* 暂停标记 */
  if (stopped) {
    ctx.fillStyle = '#2E7D32'
    ctx.fillRect(cx - 3, cy - 22, 2.2, 6)
    ctx.fillRect(cx + 0.8, cy - 22, 2.2, 6)
  } else if (running) {
    ctx.fillStyle = '#E65100'
    ctx.beginPath()
    ctx.arc(cx + 19, cy - 19, 3.2, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function drawStep2(ctx, st) {
  const GY = 88
  const FX = 196
  const PX = -242
  const PY = 36
  const D = FX - PX
  drawGround(ctx, GY)
  drawCliff(ctx, FX, -108, GY)
  drawPerson(ctx, -262, GY, { shout: st.stage >= 1, arm: 'wave' })
  lbl(ctx, '喂——', -292 + (st.stage === 1 ? Math.sin(st.time * 30) * 1.2 : 0), 6, {
    fs: 17, weight: 800, color: st.stage >= 1 ? '#1565C0' : 'rgba(120,144,156,0.55)',
  })
  lbl(ctx, '声源', -262, -118, { fs: 10, weight: 800, color: '#37474F', align: 'center' })
  lbl(ctx, '障碍物（山崖）', FX + 52, -118, { fs: 10, weight: 800, color: '#37474F', align: 'center' })

  /* 停表 */
  drawStopwatch(ctx, 0, -88, st.stopT, st.stage === 1 || st.stage === 2, st.stage >= 3)
  lbl(ctx, st.stage >= 3 ? '听到回声，停表：t = 0.80 s' : '停表：听到回声时停止计时', 0, -48, {
    fs: 8.6, weight: 800, color: st.stage >= 3 ? '#2E7D32' : '#607D8B', align: 'center',
  })

  /* 去程 */
  if (st.stage === 1) {
    for (let k = 0; k < 4; k++) {
      const r = st.goU * D - k * 30
      if (r > 6 && r < D - 2) waveArc(ctx, PX, PY, r, 1, '#1E88E5', 0.85 * (1 - 0.14 * k), { spread: 0.3 })
    }
  }
  /* 回程 */
  if (st.stage === 2) {
    for (let k = 0; k < 4; k++) {
      const r = st.backU * D - k * 30
      if (r > 6 && r < D - 2) waveArc(ctx, FX, PY, r, -1, '#FB8C00', 0.88 * (1 - 0.14 * k), { spread: 0.3 })
    }
  }
  if (st.stage === 3) {
    waveArc(ctx, -262, 40, 20, -1, '#2E7D32', 0.9, { spread: 0.5, lw: 2.6 })
  }

  /* 距离标注：未算出前是问号，算出后是 136 m */
  dimArrow(ctx, PX, FX, 100, st.lineB ? `s = ${echoDistance(S2.T_STOP)} m` : 's = ?', {
    color: st.lineB ? '#2E7D32' : '#37474F', fs: 10.5, bg: '#F7FAFD',
  })
  if (st.stage >= 3) {
    lbl(ctx, st.lineB ? '往返 272 m，除以 2 得 136 m' : '往返路程 s′ = 272 m', 0, 118, {
      fs: 9, color: st.lineB ? '#2E7D32' : '#E65100', align: 'center', weight: 700,
    })
  }

  /* 计算面板 */
  ctx.save()
  rr(ctx, -300, 126, 600, 32, 8)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#C9DAF0'
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.restore()
  if (!st.lineA) {
    lbl(ctx, st.stage === 0 ? '读停表 → 写出算式：s = vt / 2' : '正在计时… 停表后计算', 0, 142, { fs: 9.6, color: '#90A4AE', align: 'center', weight: 700 })
  } else {
    const parts = []
    parts.push(['① s′ = vt = 340 m/s × 0.8 s = 272 m（往返）', '#1565C0'])
    if (st.lineB) parts.push(['② s = s′ ÷ 2 = 272 m ÷ 2 = 136 m', '#2E7D32'])
    if (st.lineC) parts.push(['③ s = vt / 2', '#6A1B9A'])
    /* 一行排开：三段用不同颜色，超宽则缩字号 */
    const txtAll = parts.map(p => p[0]).join('   ')
    ctx.save()
    ctx.font = `800 9.6px ${FONT}`
    const wAll = ctx.measureText(txtAll).width
    ctx.restore()
    const fs = wAll > 576 ? Math.max(7.6, 9.6 * 576 / wAll) : 9.6
    let x = -288
    for (const [t, col] of parts) {
      lbl(ctx, t, x, 142, { fs, color: col, weight: 800 })
      ctx.save()
      ctx.font = `800 ${fs}px ${FONT}`
      x += ctx.measureText(t).width + fs * 1.6
      ctx.restore()
    }
  }
}

/* ============================================================
 * 步骤 ④ 回声的利用（声呐）与混响的防治
 * ============================================================ */
function drawStep3(ctx, st) {
  const TOP = -136
  const CH = 204
  const LW = 292
  /* ---------- 左卡：声呐测海深 ---------- */
  {
    const x = -300
    rr(ctx, x, TOP, LW, CH, 10)
    ctx.fillStyle = '#F3F9FF'
    ctx.fill()
    ctx.strokeStyle = '#90CAF9'
    ctx.lineWidth = 1.4
    ctx.stroke()
    lbl(ctx, '🛰 回声的利用：声呐测海底深度', x + 12, TOP + 17, { fs: 10.6, weight: 800, color: '#0D47A1' })
    /* 海面 */
    const seaTop = TOP + 52
    const seabed = TOP + 140
    const sx0 = x + 12
    const sx1 = x + 262
    /* 海水渐变 */
    ctx.save()
    const wg = ctx.createLinearGradient(0, seaTop, 0, seabed)
    wg.addColorStop(0, '#BBDEFB')
    wg.addColorStop(1, '#1565C0')
    ctx.fillStyle = wg
    ctx.fillRect(sx0, seaTop, sx1 - sx0, seabed - seaTop)
    /* 波浪海面 */
    ctx.beginPath()
    for (let px = sx0; px <= sx1; px += 4) {
      const yy = seaTop + Math.sin((px - sx0) / 9 + st.time * 2.2) * 2.2
      if (px === sx0) ctx.moveTo(px, yy)
      else ctx.lineTo(px, yy)
    }
    ctx.lineTo(sx1, seaTop + 4)
    ctx.lineTo(sx0, seaTop + 4)
    ctx.closePath()
    ctx.fillStyle = '#64B5F6'
    ctx.fill()
    ctx.strokeStyle = '#1976D2'
    ctx.lineWidth = 1.2
    ctx.beginPath()
    for (let px = sx0; px <= sx1; px += 4) {
      const yy = seaTop + Math.sin((px - sx0) / 9 + st.time * 2.2) * 2.2
      if (px === sx0) ctx.moveTo(px, yy)
      else ctx.lineTo(px, yy)
    }
    ctx.stroke()
    /* 海底 */
    ctx.beginPath()
    ctx.moveTo(sx0, seabed)
    for (let px = sx0; px <= sx1; px += 22) {
      ctx.lineTo(px + 11, seabed - 3 - ((px / 22) % 3) * 2)
      ctx.lineTo(px + 22, seabed)
    }
    ctx.lineTo(sx1, seabed + 10)
    ctx.lineTo(sx0, seabed + 10)
    ctx.closePath()
    ctx.fillStyle = '#D7C8A2'
    ctx.fill()
    ctx.strokeStyle = '#8D7B5A'
    ctx.lineWidth = 1.3
    ctx.stroke()
    /* 船 */
    const boatX = sx0 + 58
    ctx.beginPath()
    ctx.moveTo(boatX - 26, seaTop - 12)
    ctx.lineTo(boatX + 30, seaTop - 12)
    ctx.lineTo(boatX + 20, seaTop + 1)
    ctx.lineTo(boatX - 16, seaTop + 1)
    ctx.closePath()
    ctx.fillStyle = '#FFE0B2'
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.8
    ctx.lineJoin = 'round'
    ctx.stroke()
    rr(ctx, boatX - 10, seaTop - 24, 22, 12, 2)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.stroke()
    lbl(ctx, '声呐', boatX + 1, seaTop - 18, { fs: 7, weight: 800, color: '#0D47A1', align: 'center' })
    /* 超声波（向下，蓝） */
    const sonarPt = { x: boatX, y: seaTop + 2 }
    const travel = seabed - sonarPt.y
    if (st.downU > 0 && st.downU < 1 && !st.sonarDone) {
      for (let k = 0; k < 3; k++) {
        const r = st.downU * travel - k * 16
        if (r > 3 && r < travel) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(sonarPt.x, sonarPt.y, r, Math.PI * 0.22, Math.PI * 0.78)
          ctx.strokeStyle = '#E3F2FD'
          ctx.lineWidth = 2.4
          ctx.lineCap = 'round'
          ctx.globalAlpha = 0.9 - k * 0.18
          ctx.stroke()
          ctx.restore()
        }
      }
    }
    /* 回波（向上，橙） */
    if (st.upU > 0 && !st.sonarDone) {
      for (let k = 0; k < 3; k++) {
        const r = st.upU * travel - k * 16
        if (r > 3 && r < travel) {
          ctx.save()
          ctx.beginPath()
          ctx.arc(sonarPt.x, seabed, r, -Math.PI * 0.78, -Math.PI * 0.22)
          ctx.strokeStyle = '#FFCC80'
          ctx.lineWidth = 2.4
          ctx.lineCap = 'round'
          ctx.globalAlpha = 0.92 - k * 0.18
          ctx.stroke()
          ctx.restore()
        }
      }
    }
    /* 双程箭头（右侧） */
    const ax = sx1 - 16
    ctx.strokeStyle = 'rgba(255,255,255,0.75)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(ax, seaTop + 6)
    ctx.lineTo(ax, seabed - 4)
    ctx.stroke()
    ctx.fillStyle = 'rgba(255,255,255,0.85)'
    for (const yy of [seaTop + 6, seabed - 4]) {
      ctx.beginPath()
      ctx.moveTo(ax, yy + (yy < seabed / 2 ? 0 : 0))
      ctx.lineTo(ax - 4, yy + (yy < seabed / 2 ? 7 : -7))
      ctx.lineTo(ax + 4, yy + (yy < seabed / 2 ? 7 : -7))
      ctx.closePath()
      ctx.fill()
    }
    lbl(ctx, 'h', ax - 11, (seaTop + seabed) / 2, { fs: 10, weight: 800, color: '#FFFFFF', align: 'center', font: MONO })
    ctx.restore()

    /* 卡内文字 */
    lbl(ctx, `海水声速 v = ${V_SEA} m/s，t = 4.0 s（发出到收到回波）`, x + LW / 2, TOP + 162, { fs: 8.4, color: '#37474F', align: 'center', weight: 700 })
    if (st.sonarDone) {
      lbl(ctx, `h = vt/2 = ${V_SEA} m/s × 4.0 s ÷ 2 = ${sonarDepth(4.0)} m`, x + LW / 2, TOP + 184, { fs: 10.4, color: '#0D47A1', align: 'center', weight: 800 })
    } else {
      lbl(ctx, '声呐发出超声波 → 遇海底反射 → 收到回波', x + LW / 2, TOP + 184, { fs: 9, color: '#90A4AE', align: 'center', weight: 700 })
    }
  }

  /* ---------- 右卡：礼堂混响与吸音 ---------- */
  {
    const x = 8
    rr(ctx, x, TOP, LW, CH, 10)
    ctx.fillStyle = st.absorbed ? '#F4FBF4' : '#FFFBF5'
    ctx.fill()
    ctx.strokeStyle = st.absorbed ? '#A5D6A7' : '#FFCC80'
    ctx.lineWidth = 1.4
    ctx.stroke()
    lbl(ctx, '🏛 回声的防治：礼堂的混响与吸音', x + 12, TOP + 17, { fs: 10.6, weight: 800, color: st.absorbed ? '#1B5E20' : '#E65100' })
    /* 大厅框 */
    const hx0 = x + 16
    const hx1 = x + LW - 18
    const hy0 = TOP + 36
    const hy1 = TOP + 136
    rr(ctx, hx0, hy0, hx1 - hx0, hy1 - hy0, 4)
    ctx.fillStyle = st.absorbed ? '#EEF7EE' : '#FFF3E0'
    ctx.fill()
    ctx.strokeStyle = 'rgba(47,42,38,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 地面线 */
    ctx.beginPath()
    ctx.moveTo(hx0 + 2, hy1 - 12)
    ctx.lineTo(hx1 - 2, hy1 - 12)
    ctx.strokeStyle = 'rgba(47,42,38,0.45)'
    ctx.lineWidth = 1.4
    ctx.stroke()
    /* 讲话的小人 */
    const sx = hx0 + 26
    const sy = hy1 - 12
    ctx.save()
    ctx.translate(sx, sy)
    ctx.strokeStyle = INK
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(0, -34, 6.5, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF1DC'
    ctx.fill()
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -27)
    ctx.lineTo(0, -11)
    ctx.moveTo(0, -11)
    ctx.lineTo(-5, 0)
    ctx.moveTo(0, -11)
    ctx.lineTo(5, 0)
    ctx.moveTo(0, -23)
    ctx.lineTo(9, -27)
    ctx.stroke()
    ctx.restore()
    /* 右侧墙 */
    const wallX = hx1 - 14
    /* 吸音板（软包）滑入 */
    if (st.absorbU > 0) {
      ctx.save()
      ctx.globalAlpha = st.absorbU
      rr(ctx, wallX - 1, hy0 + 8, 12, hy1 - hy0 - 28, 3)
      ctx.fillStyle = '#81C784'
      ctx.fill()
      ctx.strokeStyle = '#2E7D32'
      ctx.lineWidth = 1.4
      ctx.stroke()
      for (let yy = hy0 + 16; yy < hy1 - 24; yy += 12) {
        ctx.beginPath()
        ctx.moveTo(wallX + 1, yy)
        ctx.lineTo(wallX + 9, yy)
        ctx.strokeStyle = 'rgba(27,94,32,0.5)'
        ctx.lineWidth = 1
        ctx.stroke()
      }
      ctx.restore()
    } else {
      /* 光滑硬墙 */
      rr(ctx, wallX, hy0 + 8, 8, hy1 - hy0 - 12, 2)
      ctx.fillStyle = '#B0BEC5'
      ctx.fill()
      ctx.strokeStyle = INK
      ctx.lineWidth = 1.5
      ctx.stroke()
      lbl(ctx, '光滑硬墙', wallX - 4, hy0 + 12, { fs: 7, color: '#546E7A', align: 'right', weight: 700 })
    }
    /* 反射路径：硬墙时多次反射（拖尾）；吸音后只剩很弱的一次 */
    if (st.mixOn) {
      const fade = 1 - st.absorbU
      if (fade > 0.02) {
        const pts = [
          [sx + 9, sy - 28], [wallX, hy0 + 30], [hx0 + 46, hy1 - 12], [wallX, hy1 - 30],
          [sx + 26, hy1 - 12], [wallX, hy0 + 46], [hx0 + 60, hy0 + 12], [wallX, hy0 + 70],
        ]
        ctx.save()
        ctx.globalAlpha = fade
        ctx.strokeStyle = '#E65100'
        ctx.lineWidth = 1.7
        ctx.lineJoin = 'round'
        ctx.beginPath()
        pts.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py) })
        ctx.stroke()
        for (let i = 1; i < pts.length; i++) {
          ctx.beginPath()
          ctx.arc(pts[i][0], pts[i][1], 2.4, 0, Math.PI * 2)
          ctx.fillStyle = i % 2 === 0 ? '#FB8C00' : '#E65100'
          ctx.fill()
        }
        ctx.restore()
      }
      /* 吸音后：一次弱反射 */
      if (st.absorbU > 0.2) {
        ctx.save()
        ctx.globalAlpha = st.absorbU * 0.75
        ctx.strokeStyle = '#2E7D32'
        ctx.lineWidth = 1.8
        ctx.setLineDash([5, 4])
        ctx.beginPath()
        ctx.moveTo(sx + 9, sy - 28)
        ctx.lineTo(wallX - 13, sy - 28)
        ctx.stroke()
        ctx.restore()
        lbl(ctx, '弱', wallX - 24, sy - 38, { fs: 8.4, color: '#2E7D32', weight: 800, align: 'center' })
      }
    }
    /* 状态徽标 */
    if (st.absorbed) {
      tag(ctx, hx0 + 4, hy1 + 8, '贴吸音板（松软多孔）：吸收声波 → 回声减弱、听得清', {
        bg: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20', fs: 8.2, h: 19, padX: 7,
      })
    } else if (st.mixOn) {
      tag(ctx, hx0 + 4, hy1 + 8, '光滑硬墙：多次反射 → 回声拖尾、嘈杂听不清', {
        bg: '#FFF3E0', stroke: '#FFB74D', color: '#E65100', fs: 8.2, h: 19, padX: 7,
      })
    } else {
      lbl(ctx, '礼堂里说话，声音遇到墙壁会发生什么？', hx0 + (hx1 - hx0) / 2, hy1 + 18, { fs: 8.8, color: '#90A4AE', align: 'center', weight: 700 })
    }
    lbl(ctx, '吸音材料：松软、多孔（海绵、软包、厚窗帘、地毯）', x + LW / 2, TOP + 184, { fs: 8.4, color: '#546E7A', align: 'center', weight: 600 })
  }

  /* 底部两行 */
  lbl(ctx, '回声的利用：声呐测海深、超声波探伤、蝙蝠和海豚的回声定位', 0, 92, { fs: 11, color: '#263238', align: 'center', weight: 800 })
  lbl(ctx, '回声的防治：礼堂、教室、录音棚用松软多孔的吸音材料吸收声波，减弱回声与混响', 0, 110, { fs: 9.2, color: '#607D8B', align: 'center', weight: 600 })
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
  ctx.fillText('回声与声测距 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `800 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(8.2, 10.5 * (586 - 30) / rawW) : 10.5
  ctx.font = `800 ${sumFs}px ${FONT}`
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

export default function SoundEchoScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {} })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createEchoTone()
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
            if (ev.kind === 'shout') tone.shout(ev.level || 0.8, { echo: !!ev.echo, dur: ev.dur })
            else if (ev.kind === 'ping') tone.ping(ev.freq || 1000, ev.level || 0.5, { echo: !!ev.echo })
          }
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.stage ?? -1}|${st.showA ? 1 : 0}${st.showB ? 1 : 0}${st.badgeA ? 1 : 0}${st.badgeB ? 1 : 0}${st.both ? 1 : 0}|${st.lineA ? 1 : 0}${st.lineB ? 1 : 0}${st.lineC ? 1 : 0}|${st.sonarDone ? 1 : 0}${st.mixOn ? 1 : 0}${st.absorbed ? 1 : 0}|${Math.round((st.stopT || 0) * 50)}`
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
    '▶ 对山崖喊一声，听回声',
    '▶ 比一比：10 m 与 34 m 的喊声',
    '▶ 喊一声，用停表测山崖距离',
    '▶ 看声呐测海深与礼堂吸音',
  ]
  const PRIMARY_RUN = [
    '声波去 68 m → 反射回 68 m…',
    '近处 10 m → 远处 34 m…',
    '去程 → 回程 → 停表 0.80 s → 算距离…',
    '声呐测深 → 礼堂混响 → 吸音…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['所处阶段', st.stage < 0 ? '待发声' : st.stage === 0 ? '去程' : st.stage === 1 ? '回程' : '听到回声', st.stage >= 2 ? '#2E7D32' : st.stage === 1 ? '#E65100' : '#1565C0'],
      ['山崖距离', '68 m（示意）', '#1565C0'],
      ['往返时间', '0.40 s', '#6A1B9A'],
    ]
    : step === 1
      ? [
        ['近处 10 m', st.showA ? 'Δt≈0.06 s · 听不出' : '待演示', st.showA ? '#C62828' : '#90A4AE'],
        ['远处 34 m', st.badgeB ? 'Δt=0.2 s · 听到回声' : '待演示', st.badgeB ? '#2E7D32' : '#90A4AE'],
        ['分辨条件', 'Δt ≥ 0.1 s（17 m）', '#6A1B9A'],
      ]
      : step === 2
        ? [
          ['停表读数', st.stage >= 1 ? `${st.stopT.toFixed(2)} s` : '—', st.stage >= 3 ? '#2E7D32' : '#1565C0'],
          ['往返路程 s′', st.lineA ? '272 m' : '—', '#1565C0'],
          ['到山崖 s', st.lineB ? '136 m' : '—', '#2E7D32'],
        ]
        : [
          ['声呐测深 h', st.sonarDone ? '3000 m' : '—', '#0D47A1'],
          ['海水声速', '1500 m/s', '#6A1B9A'],
          ['混响防治', st.absorbed ? '吸音材料 ✓' : '待演示', st.absorbed ? '#2E7D32' : '#90A4AE'],
        ]

  const footNote = step === 0
    ? '回声：声音遇障碍物被反射回来，再次被听到的声音'
    : step === 1
      ? '0.1 s → 17 m 只适用于 15 ℃ 空气（v = 340 m/s）；介质不同，最短距离不同'
      : step === 2
        ? 's = vt/2：t 是往返时间；÷2 是因为声音走了去、回两趟'
        : '回声可利用（声呐、回声定位），也可防治（松软多孔材料吸声）'

  const title = '回声与声测距'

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
        <NbSoundEchoLab key={labKey} />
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
                <div style={styles.panelTitle}>🔊 回声与声测距</div>
                <div style={styles.panelSub}>回声的产生 · 0.1 s 与 17 m · 回声测距 · 声呐与吸音</div>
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