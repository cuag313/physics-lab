import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundNoiseLab from './NbSoundNoiseLab'
import { chip } from './brownianRig'
import {
  DB_STRIP, MEASURE_MAP, levelInfo, clamp,
  irregularWave, melodyFreq,
} from './soundNoiseModel'
import { createNoiseTone } from './noiseTone'

/**
 * SoundNoiseScene — 噪声的防治（人教版八年级上册 第二章 第4节 噪声的危害和控制）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 噪声从哪里来：音叉（有规律振动 → 波形规则 → 乐音） vs 电钻（无规则振动 → 波形杂乱 → 噪声）
 *      → 物理学角度：发声体做无规则振动时发出的声音叫噪声
 *   ② 分贝（dB）：声级计依次测 图书馆 40 / 正常说话 60 / 马路交通 80 / 工厂车间 95 dB，
 *      色带对应 30~40 理想安静、≤50 休息睡眠、≤70 工作学习、≤90 保护听力、>90 伤听力；
 *      强调 0 dB 是听觉下限，不是没有声音
 *   ③ 控制噪声三途径：同一声源未防治时接收处 70 dB → 声源处（消声/禁鸣）60 → 传播中（隔音墙）48
 *      → 人耳处（耳罩）28 dB（示例值）；隔音墙只能减弱不能完全消除
 *   ④ 乐声也会成为噪声：同一段音乐（波形都规则）白天公园是乐声、深夜窗外扰民就是噪声
 *      → 环境保护角度定义
 *
 * Tab2 自己动手：NbSoundNoiseLab（声级计 + 噪声源音箱 + 隔音板 + 隔音耳罩，写实实验台）。
 * 物理口径统一在 soundNoiseModel.js；音效统一在 noiseTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"PingFang SC","Microsoft YaHei",system-ui"'
const INK = '#2F2A26'

const DUR = [5.0, 5.9, 6.4, 5.2]

const STEPS = [
  { short: '① 噪声从哪里来', name: '① 噪声从哪里来：无规则振动发出噪声' },
  { short: '② 分贝（dB）', name: '② 分贝（dB）：声音强弱的等级' },
  { short: '③ 控制噪声三途径', name: '③ 控制噪声：声源处 → 传播中 → 人耳处' },
  { short: '④ 乐声也会成为噪声', name: '④ 乐声也会成为噪声：环境保护角度' },
]

const STEP_GUIDE = {
  0: [
    '先听音叉：敲响后看示波器，波形是一条平滑、规则的曲线（有固定频率、固定周期），这是乐音。',
    '再听电钻：钻头转动时振动杂乱无章，示波器上的波形高低起伏、没有固定规律，这是噪声。',
    '从物理学角度比较：乐音由发声体做有规律振动产生；噪声由发声体做无规则振动产生。',
    '结论：物理学角度——发声体做无规则振动时发出的声音叫噪声；不是看声音“好不好听”。',
  ],
  1: [
    '用声级计（分贝仪）测声音的强弱等级，单位是分贝，符号 dB。',
    '依次读出四种情境的声级：图书馆约 40 dB、正常说话约 60 dB、马路交通约 80 dB、工厂车间约 95 dB。',
    '看色带与指针：30~40 dB 是较理想的安静环境；为保证休息和睡眠，声音不能超过 50 dB。',
    '为保证工作和学习，声音不能超过 70 dB；为保证听力不受损害，声音不能超过 90 dB；长期在 90 dB 以上会严重影响听力。',
    '注意：0 dB 不是没有声音，而是人耳刚能听到的最微弱声音（听觉下限）。',
  ],
  2: [
    '观察：没有采取任何措施时，声源（汽车）发出的噪声传到接收处，声级计示数为 70 dB。',
    '途径① 声源处：给汽车装消声器、禁止鸣笛（防止噪声产生），接收处示数降到 60 dB。',
    '途径② 传播过程中：在声源和人之间设置隔音墙、绿化带（阻断噪声传播），示数降到 48 dB。',
    '途径③ 人耳处：戴上耳塞或隔音耳罩（防止噪声进入人耳），示数降到 28 dB。',
    '结论：控制噪声要从声源处、传播过程中、人耳处三个环节入手。',
  ],
  3: [
    '先听白天：公园里播放的音乐声，示波器上波形规则，听起来悦耳——这是乐声。',
    '再听深夜 23:00：同一段音乐从窗外传来，吵得人无法入睡——这时它就是噪声。',
    '比较：两段音乐波形完全相同（都规则），但所处场合不同，判断结果不同。',
    '从环境保护角度看：凡是妨碍人们正常休息、学习和工作的声音，以及对人们要听的声音产生干扰的声音，都属于噪声。',
  ],
}

const STEP_NOTES = {
  0: [
    '物理学角度：发声体做无规则振动时发出的声音叫噪声；做有规律振动时发出的声音叫乐音。',
    '示波器上：乐音波形规则、有固定频率和周期；噪声波形杂乱无章、没有固定频率。',
    '“乐音”与“噪声”的物理区别在于振动是否规则，与个人觉得“好不好听”无关。',
    '实际中很多噪声（如电钻、刮玻璃、风噪）都是多种频率混杂的无规则振动，听感刺耳、烦躁。',
  ],
  1: [
    'dB（分贝）是声级（声音强弱等级）的单位，不是频率的单位；音调高低由频率 Hz 决定。',
    '分贝是对数单位：声级每升高 10 dB，声音的强度约变为原来的 10 倍；每升高 3 dB 约变为 2 倍。',
    '0 dB 只表示人耳刚能听到的最微弱声音（听觉下限），不是“没有声音”；30~40 dB 才是较理想的安静环境。',
    '长期暴露在 90 dB 以上的噪声环境中会严重影响听力，很强的噪声还可能损伤鼓膜。',
  ],
  2: [
    '三条途径：声源处（防止噪声产生）、传播过程中（阻断噪声传播）、人耳处（防止噪声进入人耳）。',
    '隔音墙、隔音板、绿化带只能减弱噪声，不能完全消除；戴耳塞、耳罩是防止噪声进入人耳，不是让声源停止振动。',
    '本实验中的“−10 dB、−12 dB、−20 dB”为示例值（约值），实际数值与材料、距离、声源性质等有关。',
    '实际防治噪声常常多途径同时进行：例如马路旁“禁鸣 + 绿化带 + 隔音墙”，居民休息时再关窗。',
  ],
  3: [
    '从环境保护角度看，判断是不是噪声，关键看它是否妨碍人们正常休息、学习和工作，或干扰人们要听的声音。',
    '同一段音乐，白天在公园里是悦耳的乐声，深夜在居民楼窗外影响他人休息，就属于噪声。',
    '环境保护角度定义的噪声与发声体振动是否规则无关：波形规则的声音也可能是噪声。',
    '噪声污染危害：影响睡眠、学习和工作效率，强噪声还会损伤听力、引起烦躁等。',
  ],
}

const CONCLUSION = {
  0: '物理学角度：发声体做无规则振动时发出的声音叫噪声；发声体做有规律振动时发出的声音是乐音。波形杂乱无章、没有固定频率是噪声波形的特征。',
  1: '声音的强弱等级用分贝（dB）表示。0 dB 是人耳刚能听到的最微弱声音，不是没有声音；30~40 dB 是较理想的安静环境；为保证休息和睡眠不超过 50 dB，保证工作和学习不超过 70 dB，保护听力不超过 90 dB。',
  2: '控制噪声的三条途径：① 在声源处防止噪声产生（消声器、禁止鸣笛）；② 在传播过程中阻断噪声传播（隔音墙、绿化带）；③ 在人耳处防止噪声进入人耳（耳塞、耳罩）。',
  3: '从环境保护角度看，凡是妨碍人们正常休息、学习和工作的声音，以及对人们要听的声音产生干扰的声音，都属于噪声。乐音在特定场合也可能成为噪声。',
}

const LESSON = {
  purpose: '噪声从哪里来？它有多强？怎样从声源、传播过程和人耳处三个环节控制噪声？',
  principle: '从物理学角度看，发声体做无规则振动时发出的声音叫噪声（波形杂乱无章）；从环境保护角度看，凡是妨碍人们正常休息、学习和工作的声音，以及对人们要听的声音产生干扰的声音，都属于噪声。声音的强弱等级用分贝（dB）表示，0 dB 是人耳刚能听到的最微弱声音（听觉下限）。控制噪声的途径：在声源处防止噪声产生、在传播过程中阻断噪声传播、在人耳处防止噪声进入人耳。',
  apparatus: '声级计（手持式数字分贝仪，约 55×140 mm，带 Ø40 mm 防风海绵球）、噪声源音箱、隔音板、隔音耳罩，演示用 音叉、电钻（模拟）。',
}

const HANDS_ON = {
  task: '在右侧器材台按顺序点卡片装好「声级计 → 噪声源音箱 → 隔音板 → 隔音耳罩」，再：① 点「▶ 开始测量」，听噪声、看声级计读数与色带；② 切换「交通噪声 / 施工电钻 / 广场音响」，比较声级；③ 依次采取三项措施：声源处（消声罩 / 禁鸣）、传播中（立隔音板）、人耳处（戴隔音耳罩），每次看读数下降多少并记录；④ 三项都试过后看结论，说出控制噪声的三条途径。',
  apparatus: '手持式数字声级计（机身约 54×136 mm，顶部 Ø40 mm 防风海绵球，总高约 18 cm，测量范围 30~130 dB）、桌面噪声源音箱（约 160×115 mm）、隔音板（演示件约 180×155 mm）、隔音耳罩（罩杯外径约 75 mm，展开总宽约 180 mm）。画布内 1 cm = 10 px，声级计放在听音位（接收处）。',
  tips: '先装声级计，再放噪声源音箱、隔音板、隔音耳罩（顺序不对会提示）；先点「▶ 开始测量」再采取防治措施；每次只改变一项措施，才能看清读数变化；“消声罩、隔音板、耳罩”的降噪数是示例值（约 10、12、20 dB）；戴耳罩后的读数是进入人耳的等效声级；隔音板只能减弱噪声不能完全消除；0 dB 不是没有声音。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))
const ease = u => {
  const x = clamp01(u)
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2
}
const noiseLevelForDb = db => clamp(0.05 + 0.7 * Math.pow(10, (db - 80) / 20), 0.05, 0.95)
const dBright = db => {
  if (db < 40) return '#7CFFB2'
  if (db <= 50) return '#C5F28A'
  if (db <= 70) return '#FFE082'
  if (db <= 90) return '#FFB74D'
  return '#FF7A6B'
}

/* ---------- 四步演示的演示数据（画布、侧栏、音效共用） ---------- */
const DB_SEGS = [
  { t: 0.45, db: 40, name: '图书馆', sub: '翻书、轻声细语' },
  { t: 1.80, db: 60, name: '正常说话', sub: '两人面对面交谈' },
  { t: 3.15, db: 80, name: '马路交通', sub: '车流、鸣笛' },
  { t: 4.50, db: 95, name: '工厂车间', sub: '机器轰鸣' },
]
const STEP2_T = [0.4, 1.7, 3.0, 4.3]
const STEP2_DB = [70, 60, 48, 28]

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = { step, time: tt, done, running, u: clamp01(tt / dur) }

  if (step === 0) {
    const T_TONE = 0.45
    const T_NOISE = 2.55
    const END_NOISE = 4.7
    const toneOn = tt >= T_TONE && tt < T_NOISE
    const noiseOn = tt >= T_NOISE && tt < END_NOISE
    const growTone = ease(clamp01((tt - T_TONE) / 0.3))
    const growNoise = ease(clamp01((tt - T_NOISE) / 0.35))
    const phase = tt < T_NOISE ? 0 : 1
    let tone = null
    if (toneOn) tone = { kind: 'tone', type: 'sine', freq: 440, level: 0.75 }
    else if (noiseOn) tone = { kind: 'noise', level: 0.55, cutoff: 5500 }
    return { ...base, phase, toneOn, noiseOn, growTone, growNoise, tone }
  }

  if (step === 1) {
    let idx = -1
    for (let i = 0; i < DB_SEGS.length; i++) if (tt >= DB_SEGS[i].t) idx = i
    let db = 40
    if (idx >= 0) {
      const prev = idx === 0 ? 40 : DB_SEGS[idx - 1].db
      db = prev + (DB_SEGS[idx].db - prev) * ease(clamp01((tt - DB_SEGS[idx].t) / 0.3))
    }
    const active = !done && idx >= 0
    const tone = active
      ? { kind: 'noise', level: noiseLevelForDb(db), cutoff: 6500 }
      : null
    return { ...base, idx, db, active, tone }
  }

  if (step === 2) {
    let stage = -1
    for (let i = 0; i < STEP2_T.length; i++) if (tt >= STEP2_T[i]) stage = i
    let db = 70
    if (stage >= 0) {
      const prev = stage === 0 ? 70 : STEP2_DB[stage - 1]
      db = prev + (STEP2_DB[stage] - prev) * ease(clamp01((tt - STEP2_T[stage]) / 0.25))
    }
    const sIdx = Math.max(0, stage)
    const active = { source: sIdx >= 1, path: sIdx >= 2, ear: sIdx >= 3 }
    const sndDb = STEP2_DB[sIdx]
    const tone = stage >= 0 && !done
      ? {
        kind: 'noise',
        level: noiseLevelForDb(sndDb),
        cutoff: sIdx >= 3 ? 900 : sIdx >= 2 ? 3500 : 6000,
      }
      : null
    return { ...base, stage, db, active, tone }
  }

  /* step 3：白天 → 深夜，同一段音乐 */
  const T_NIGHT = 2.6
  const night = tt >= T_NIGHT
  const active = tt >= 0.35 && !done
  const tone = active
    ? { kind: 'tone', type: 'sine', freq: melodyFreq(tt - 0.35), level: 0.7 }
    : null
  return { ...base, night, tone }
}

function summaryText(step, st) {
  if (step === 0) {
    if (st.phase === 0 && st.growTone <= 0.01) return '先听音叉、看波形：有规律振动发出的声音是乐音'
    if (st.phase === 0) return '音叉：有规律振动 → 波形规则、有固定频率 → 乐音'
    if (st.growNoise <= 0.01) return '再听电钻：钻头振动杂乱无章，波形会是什么样？'
    return '电钻：无规则振动 → 波形杂乱、没有固定频率 → 噪声（物理学角度）'
  }
  if (step === 1) {
    if (st.idx < 0) return '用声级计测一测：常见声音的强弱等级用分贝（dB）表示'
    if (st.idx === 0) return '图书馆约 40 dB：30~40 dB 是较理想的安静环境'
    if (st.idx === 1) return '正常说话约 60 dB：超过 50 dB，会影响旁人休息和睡眠'
    if (st.idx === 2) return '马路交通约 80 dB：超过 70 dB，会干扰工作和学习'
    return '工厂车间约 95 dB：长期在 90 dB 以上会严重影响听力；0 dB 是听觉下限，不是没有声音'
  }
  if (step === 2) {
    if (st.stage < 0) return '未采取任何防治措施：声波直接传到人耳，接收处 70 dB'
    if (st.stage === 0) return '未防治：接收处 70 dB → 逐项采取声源处、传播中、人耳处的措施'
    if (st.stage === 1) return '① 声源处（消声器 / 禁止鸣笛）：防止噪声产生 → 接收处 70 → 60 dB'
    if (st.stage === 2) return '② 传播中（隔音墙 / 绿化带）：阻断噪声传播 → 60 → 48 dB（只能减弱，不能消除）'
    return '③ 人耳处（耳塞 / 隔音耳罩）：防止噪声进入人耳 → 48 → 28 dB，三条途径共同防控'
  }
  if (!st.running && !st.done && st.time === 0) return '同一段音乐（波形规则）：白天在公园里和深夜在窗外，一样吗？'
  if (!st.night) return '白天 · 公园里：音乐声波形规则、有固定频率 → 悦耳的乐声'
  if (st.done) return '环境保护角度：妨碍人们正常休息、学习和工作的声音，都属于噪声'
  return '深夜 23:00 · 窗外：还是那段音乐、波形同样规则 → 吵得人睡不着，成了噪声'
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
  ctx.font = `${opts.weight || 700} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  ctx.restore()
  return tag(ctx, rightX - w, y, text, opts)
}

/** 居中排一排胶囊标签，items: [text, style] */
function tagRowCentered(ctx, cx, y, items) {
  const widths = []
  ctx.save()
  for (const [text, o] of items) {
    const { fs = 9.4, padX = 8 } = o
    ctx.font = `800 ${fs}px ${FONT}`
    widths.push(ctx.measureText(text).width + padX * 2)
  }
  ctx.restore()
  const gap = 8
  const total = widths.reduce((a, b) => a + b, 0) + gap * (items.length - 1)
  let x = cx - total / 2
  items.forEach(([text, o], i) => {
    tag(ctx, x, y, text, { h: 20, fs: 9.4, padX: 8, ...o })
    x += widths[i] + gap
  })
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
  ctx.strokeStyle = 'rgba(150,240,190,0.3)'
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

/** 右下角“未设置/待启用”虚线框（隔音墙等） */
function dashedSlot(ctx, x, y, w, h, r, text) {
  ctx.save()
  ctx.setLineDash([5, 4])
  rr(ctx, x, y, w, h, r)
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.setLineDash([])
  lbl(ctx, text, x + w / 2, y + h / 2, { fs: 8.6, weight: 700, color: 'rgba(96,125,139,0.8)', align: 'center' })
  ctx.restore()
}

/* ================= Tab1 各步骤绘制 ================= */

/** ① 噪声从哪里来：音叉（乐音）vs 电钻（噪声） */
function drawStepSource(ctx, st) {
  const tt = st.time
  const panels = [
    {
      x: -300, title: '音叉：有规律振动', deep: '#1565C0', accent: '#1976D2',
      trace: '#6FD3FF', kind: 'tone', active: st.phase === 0 && st.growTone > 0.01,
      grow: st.growTone, alpha: st.phase === 1 ? 0.55 : 1,
      line1: '有规律振动 → 波形规则', line2: '振动有固定频率和周期（近似纯音）',
    },
    {
      x: 8, title: '电钻：无规则振动', deep: '#BF360C', accent: '#E64A19',
      trace: '#FFB74D', kind: 'noise', active: st.phase === 1 && st.growNoise > 0.01,
      grow: st.growNoise, alpha: 1,
      line1: '无规则振动 → 波形杂乱', line2: '振动杂乱无章、没有固定频率',
    },
  ]
  const PW = 292
  const PY = -136
  const PH = 198

  for (const p of panels) {
    const { x } = p
    ctx.save()
    ctx.globalAlpha = p.alpha
    rr(ctx, x, PY, PW, PH, 9)
    ctx.fillStyle = 'rgba(255,255,255,0.92)'
    ctx.fill()
    ctx.strokeStyle = p.active ? p.accent : '#CFD8DC'
    ctx.lineWidth = p.active ? 1.9 : 1.2
    ctx.stroke()
    ctx.fillStyle = p.accent
    ctx.beginPath()
    ctx.roundRect(x + 8, PY + 10, 4, 18, 2)
    ctx.fill()
    lbl(ctx, p.title, x + 18, PY + 17, { fs: 11.8, weight: 800, color: '#263238' })

    /* 示波器屏幕 */
    const sx = x + 148
    const sy = -102
    const sw = 132
    const sh = 82
    rr(ctx, sx, sy, sw, sh, 5)
    ctx.fillStyle = '#0B1F18'
    ctx.fill()
    ctx.strokeStyle = '#080C0A'
    ctx.lineWidth = 1.6
    ctx.stroke()
    drawGrid(ctx, sx, sy, sw, sh, 5, 3)
    if (p.grow > 0.01) {
      if (p.kind === 'tone') {
        drawTrace(ctx, sx, sy, sw, sh, u => Math.sin(Math.PI * 2 * 3 * u - tt * 2.6), 26 * p.grow, { color: p.trace, lw: 2.2 })
      } else {
        drawTrace(ctx, sx, sy, sw, sh, u => irregularWave(u * 0.016 + tt * 0.012) * 0.95, 26 * p.grow, { color: p.trace, lw: 1.9, n: 280 })
      }
      lbl(ctx, p.kind === 'tone' ? '规则波形' : '杂乱波形', sx + 6, sy + 11, { fs: 8, weight: 700, color: 'rgba(200,255,225,0.82)' })
    } else {
      drawTrace(ctx, sx, sy, sw, sh, () => 0, 0, { color: 'rgba(124,255,178,0.45)', lw: 1.6, glow: false })
      lbl(ctx, '未发声', sx + 6, sy + 11, { fs: 8, weight: 700, color: 'rgba(170,255,210,0.55)' })
    }

    /* 左侧器材：音叉 / 电钻 */
    const cx = x + 74
    if (p.kind === 'tone') {
      const jig = p.active ? Math.sin(tt * Math.PI * 2 * 28) * 1.3 : 0
      ctx.save()
      ctx.translate(cx, 0)
      ctx.strokeStyle = '#455A64'
      ctx.lineWidth = 5.2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(-13 + jig, -92)
      ctx.lineTo(-13 + jig, -54)
      ctx.quadraticCurveTo(-13 + jig, -40, 0, -40)
      ctx.quadraticCurveTo(13 + jig, -40, 13 + jig, -54)
      ctx.lineTo(13 + jig, -92)
      ctx.stroke()
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(-15 + jig, -90)
      ctx.lineTo(-15 + jig, -55)
      ctx.stroke()
      /* 手柄 */
      ctx.strokeStyle = '#455A64'
      ctx.lineWidth = 5.2
      ctx.beginPath()
      ctx.moveTo(0, -40)
      ctx.lineTo(0, -16)
      ctx.stroke()
      ctx.restore()
      /* 振动弧线 */
      if (p.active) {
        for (const sgn of [-1, 1]) {
          for (let k = 1; k <= 2; k++) {
            ctx.beginPath()
            ctx.arc(cx + sgn * 21, -82, 4 + k * 4, sgn > 0 ? -0.7 : Math.PI - 0.7, sgn > 0 ? 0.7 : Math.PI + 0.7)
            ctx.strokeStyle = `rgba(21,101,192,${(0.75 - k * 0.2).toFixed(2)})`
            ctx.lineWidth = 1.6
            ctx.stroke()
          }
        }
      }
      lbl(ctx, '音叉', cx, -8, { fs: 9, weight: 700, color: '#546E7A', align: 'center' })
    } else {
      const jig = p.active ? Math.sin(tt * Math.PI * 2 * 36) * 0.9 : 0
      ctx.save()
      ctx.translate(cx + jig, 0)
      /* 机身后盖 */
      rr(ctx, -42, -74, 10, 18, 3)
      ctx.fillStyle = '#546E7A'
      ctx.fill()
      /* 机身 */
      rr(ctx, -34, -78, 66, 28, 8)
      const g = ctx.createLinearGradient(0, -78, 0, -50)
      g.addColorStop(0, '#607D8B')
      g.addColorStop(1, '#263238')
      ctx.fillStyle = g
      ctx.fill()
      ctx.strokeStyle = '#1C262C'
      ctx.lineWidth = 1.5
      ctx.stroke()
      /* 散热孔 */
      for (let i = 0; i < 4; i++) {
        ctx.beginPath()
        ctx.moveTo(-24 + i * 7, -70)
        ctx.lineTo(-24 + i * 7, -58)
        ctx.strokeStyle = 'rgba(20,28,34,0.75)'
        ctx.lineWidth = 1.8
        ctx.stroke()
      }
      /* 夹头与钻头 */
      rr(ctx, 32, -70, 10, 12, 2)
      ctx.fillStyle = '#90A4AE'
      ctx.fill()
      ctx.strokeStyle = '#37474F'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(42, -64)
      ctx.lineTo(64, -64)
      ctx.strokeStyle = '#B0BEC5'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.stroke()
      /* 手柄 */
      ctx.beginPath()
      ctx.moveTo(-20, -50)
      ctx.lineTo(8, -50)
      ctx.lineTo(2, -24)
      ctx.lineTo(-18, -24)
      ctx.closePath()
      ctx.fillStyle = '#37474F'
      ctx.fill()
      ctx.strokeStyle = '#1C262C'
      ctx.lineWidth = 1.3
      ctx.stroke()
      /* 扳机 */
      rr(ctx, 2, -48, 9, 9, 2)
      ctx.fillStyle = '#FFB74D'
      ctx.fill()
      ctx.restore()
      if (p.active) {
        /* 钻头处的碎屑/振动线 */
        for (let i = 0; i < 3; i++) {
          const a = 0.35 + 0.3 * Math.sin(tt * 24 + i * 2)
          ctx.beginPath()
          ctx.moveTo(cx + 46 + i * 6, -72 - i * 3)
          ctx.lineTo(cx + 53 + i * 6, -82 - i * 3)
          ctx.strokeStyle = `rgba(230,74,25,${a.toFixed(2)})`
          ctx.lineWidth = 1.6
          ctx.stroke()
        }
      }
      lbl(ctx, '电钻', cx, -8, { fs: 9, weight: 700, color: '#546E7A', align: 'center' })
    }

    /* 面板下方两行说明 */
    lbl(ctx, p.line1, x + 14, 6, { fs: 10.4, weight: 800, color: p.deep })
    lbl(ctx, p.line2, x + 14, 28, { fs: 9.2, weight: 600, color: '#546E7A' })

    /* 正在发声角标 */
    if (p.active && !st.done) {
      tagRight(ctx, x + PW - 8, PY + 8, '♪ 正在发声', {
        bg: 'rgba(255,255,255,0.12)', stroke: p.accent, color: p.deep, fs: 8.2, h: 16, padX: 7,
      })
    }
    ctx.restore()
  }

  lbl(ctx, '物理学角度：发声体做无规则振动时发出的声音叫噪声', 0, 88, {
    fs: 12.2, weight: 800, color: '#37474F', align: 'center',
  })
  lbl(ctx, '乐音与噪声的物理区别在于振动是否规则，与“好不好听”无关（波形由示波器显示）', 0, 108, {
    fs: 9.6, weight: 600, color: '#607D8B', align: 'center',
  })
}

/** ② 分贝（dB）：声级计测四种声音 + 色带 */
function drawStepDb(ctx, st) {
  const tt = st.time
  const idx = st.idx
  const db = st.db
  const dbR = Math.round(db)
  const bright = dBright(dbR)

  /* 左：声级计 LCD */
  rr(ctx, -300, -134, 280, 90, 10)
  ctx.fillStyle = '#0B1F18'
  ctx.fill()
  ctx.strokeStyle = idx >= 0 ? bright : '#2F4A3E'
  ctx.lineWidth = 1.8
  ctx.stroke()
  lbl(ctx, '声级计示数（模拟）', -288, -122, { fs: 8.6, weight: 700, color: 'rgba(170,255,210,0.72)' })
  ctx.save()
  ctx.font = '800 38px "Consolas","Courier New",monospace'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = bright
  ctx.shadowColor = bright
  ctx.shadowBlur = 8
  const numTxt = idx < 0 ? '--.-' : db.toFixed(1)
  ctx.fillText(numTxt, -290, -80)
  const numW = ctx.measureText(numTxt).width
  ctx.shadowBlur = 0
  ctx.font = `800 15px ${FONT}`
  ctx.fillStyle = bright
  ctx.fillText('dB', -290 + numW + 6, -68)
  ctx.restore()
  if (idx >= 0) {
    lbl(ctx, DB_SEGS[idx].name, -32, -104, { fs: 15, weight: 800, color: '#E8F5E9', align: 'right' })
    lbl(ctx, DB_SEGS[idx].sub, -32, -84, { fs: 9, weight: 600, color: 'rgba(176,190,197,0.85)', align: 'right' })
    lbl(ctx, '♪ 正在测量', -32, -62, { fs: 8.6, weight: 700, color: 'rgba(170,255,210,0.75)', align: 'right' })
  } else {
    lbl(ctx, '点击下方按钮开始测量', -32, -92, { fs: 9.4, weight: 600, color: 'rgba(176,190,197,0.8)', align: 'right' })
  }

  /* 右：常见声音的声级列表 */
  rr(ctx, 0, -134, 300, 90, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.92)'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, '常见声音的声级（约值）', 12, -122, { fs: 9.4, weight: 800, color: '#37474F' })
  const rows = [
    [40, '图书馆（安静）', '#2E7D32'],
    [60, '正常说话', '#7CB342'],
    [80, '马路交通', '#F57F17'],
    [95, '工厂车间', '#C62828'],
  ]
  rows.forEach(([d, nm, col], i) => {
    const yy = -107 + i * 17.5
    if (i === idx) {
      rr(ctx, 6, yy - 7.5, 288, 16, 5)
      ctx.fillStyle = 'rgba(255,213,79,0.22)'
      ctx.fill()
    }
    ctx.beginPath()
    ctx.arc(16, yy, 3.2, 0, Math.PI * 2)
    ctx.fillStyle = i === idx ? col : 'rgba(120,144,156,0.5)'
    ctx.fill()
    lbl(ctx, nm, 25, yy, { fs: 9.8, weight: i === idx ? 800 : 600, color: i === idx ? '#263238' : '#546E7A' })
    lbl(ctx, `约 ${d} dB`, 286, yy, { fs: 9.8, weight: 800, color: i === idx ? col : '#78909C', align: 'right' })
  })

  /* 声级色带（0~120 dB） */
  const x0 = -290
  const x1 = 290
  const y0 = 6
  const barH = 24
  const W = x1 - x0
  const dbx = d => x0 + (clamp(d, 0, 120) / 120) * W
  ctx.save()
  rr(ctx, x0, y0, W, barH, 6)
  ctx.clip()
  for (const z of DB_STRIP) {
    ctx.fillStyle = z.color
    ctx.fillRect(dbx(z.from), y0, dbx(z.to) - dbx(z.from) + 0.6, barH)
  }
  ctx.restore()
  rr(ctx, x0, y0, W, barH, 6)
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.2
  ctx.stroke()
  const ticks = [0, 30, 40, 50, 70, 90, 120]
  for (const d of ticks) {
    const px = dbx(d)
    ctx.beginPath()
    ctx.moveTo(px, y0 + barH)
    ctx.lineTo(px, y0 + barH + 6)
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1
    ctx.stroke()
    const txt = d === 0 ? '0 dB' : d === 120 ? '120 dB' : String(d)
    const al = d === 0 ? 'left' : d === 120 ? 'right' : 'center'
    const tx = d === 0 ? px : d === 120 ? px : px
    lbl(ctx, txt, tx, y0 + barH + 15, { fs: 8.4, weight: 700, color: '#546E7A', align: al })
  }
  /* 指针 */
  if (idx >= 0) {
    const px = dbx(db)
    ctx.save()
    ctx.beginPath()
    ctx.moveTo(px, y0 + barH - 2)
    ctx.lineTo(px - 6.5, y0 - 8)
    ctx.lineTo(px + 6.5, y0 - 8)
    ctx.closePath()
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(px, y0)
    ctx.lineTo(px, y0 + barH)
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(px, y0 + barH / 2, 4.5, 0, Math.PI * 2)
    ctx.fillStyle = '#263238'
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.6
    ctx.stroke()
    ctx.restore()
  }

  /* 三条保护界限 + 0 dB 提示 */
  tagRowCentered(ctx, 0, 58, [
    ['≤ 50 dB：保证休息和睡眠', { bg: '#F1F8E9', stroke: '#AED581', color: '#33691E' }],
    ['≤ 70 dB：保证工作和学习', { bg: '#FFF8E1', stroke: '#FFD54F', color: '#8D6E00' }],
    ['≤ 90 dB：保护听力', { bg: '#FFF3E0', stroke: '#FFB74D', color: '#BF360C' }],
    ['> 90 dB 长期：损伤听力', { bg: '#FFEBEE', stroke: '#EF9A9A', color: '#B71C1C' }],
  ])
  lbl(ctx, '0 dB 不是没有声音！它是人耳刚能听到的最微弱声音（听觉下限）', 0, 94, {
    fs: 11, weight: 800, color: '#37474F', align: 'center',
  })
  lbl(ctx, '30~40 dB 是较理想的安静环境；dB（分贝）表示声音的强弱等级，不是频率', 0, 112, {
    fs: 9.5, weight: 600, color: '#546E7A', align: 'center',
  })
  lbl(ctx, '分贝是对数单位：声级每升高 10 dB，声音的强度约变为原来的 10 倍', 0, 128, {
    fs: 9.2, weight: 600, color: '#607D8B', align: 'center',
  })
  /* 顶部提示 */
  tagRight(ctx, 300, -166, st.active ? `声级计：${db.toFixed(1)} dB · ${levelInfo(dbR).word}` : '声音强弱的等级：分贝（dB）', {
    bg: '#E8F5E9', stroke: '#A5D6A7', color: '#2E7D32', fs: 9.6, h: 19,
  })
  void tt
}

/** ③ 控制噪声三途径：声源（汽车）→ 隔音墙 → 人耳 */
function drawStepControl(ctx, st) {
  const tt = st.time
  const stage = st.stage
  const db = st.db
  const act = st.active
  const floorY = 58
  const arcAmp = clamp(0.28 + db / 100 * 0.72, 0.28, 1)

  /* 三张途径卡片 */
  const cards = [
    { x: -300, no: '①', zone: '声源处', how: '防止噪声产生', eg: '消声器 / 禁止鸣笛', cut: '−10 dB', color: '#EF6C00', bg: '#FFF3E0', on: stage >= 1 },
    { x: -93, no: '②', zone: '传播中', how: '阻断噪声传播', eg: '隔音墙 / 绿化带', cut: '−12 dB', color: '#1565C0', bg: '#E3F2FD', on: stage >= 2 },
    { x: 114, no: '③', zone: '人耳处', how: '防止噪声进入人耳', eg: '耳塞 / 隔音耳罩', cut: '−20 dB', color: '#2E7D32', bg: '#E8F5E9', on: stage >= 3 },
  ]
  for (const c of cards) {
    ctx.save()
    ctx.globalAlpha = c.on || stage < 0 ? 1 : 0.62
    rr(ctx, c.x, -138, 186, 54, 8)
    ctx.fillStyle = c.on ? c.bg : 'rgba(255,255,255,0.9)'
    ctx.fill()
    ctx.strokeStyle = c.on ? c.color : '#CFD8DC'
    ctx.lineWidth = c.on ? 1.8 : 1.1
    ctx.stroke()
    lbl(ctx, `${c.no} ${c.zone}`, c.x + 10, -126, { fs: 10.8, weight: 800, color: c.color })
    lbl(ctx, c.cut, c.x + 176, -126, { fs: 10, weight: 800, color: c.on ? c.color : '#90A4AE', align: 'right' })
    lbl(ctx, c.how, c.x + 10, -111, { fs: 9.3, weight: 700, color: '#37474F' })
    lbl(ctx, c.eg, c.x + 10, -96, { fs: 8.5, weight: 600, color: '#607D8B' })
    ctx.restore()
  }

  /* 地面 */
  ctx.beginPath()
  ctx.moveTo(-300, floorY)
  ctx.lineTo(300, floorY)
  ctx.strokeStyle = 'rgba(90,120,140,0.5)'
  ctx.lineWidth = 1.8
  ctx.stroke()

  /* 声波（声源 → 右传播） */
  const Sx = -170
  const Sy = 26
  const maxR = 420
  const barrierEdgeX = -44
  const blockR = barrierEdgeX - Sx
  if (stage >= 0) {
    for (let k = 0; k < 5; k++) {
      const r = 14 + ((tt * 155 + k * 92) % maxR)
      if (act.path && r > blockR - 4) continue
      const a = (1 - r / maxR) * 0.82 * arcAmp
      if (a < 0.03) continue
      ctx.beginPath()
      ctx.arc(Sx, Sy, r, -0.5, 0.5)
      ctx.strokeStyle = `rgba(255,140,60,${a.toFixed(3)})`
      ctx.lineWidth = 2.5
      ctx.lineCap = 'round'
      ctx.stroke()
    }
    if (act.path) {
      /* 透过隔音墙的“残余”弱声波 */
      for (let k = 0; k < 2; k++) {
        const r = 12 + ((tt * 55 + k * 30) % 60)
        const a = (1 - r / 72) * 0.32 * arcAmp
        ctx.beginPath()
        ctx.arc(-8, 26, r, -0.42, 0.42)
        ctx.strokeStyle = `rgba(255,140,60,${a.toFixed(3)})`
        ctx.lineWidth = 1.8
        ctx.lineCap = 'round'
        ctx.stroke()
      }
    }

    }
  /* 汽车（声源） */
  {
    const carY = 0
    ctx.save()
    ctx.translate(0, carY)
    ctx.beginPath()
    ctx.moveTo(-284, 56)
    ctx.lineTo(-280, 34)
    ctx.quadraticCurveTo(-268, 18, -244, 18)
    ctx.lineTo(-218, 18)
    ctx.quadraticCurveTo(-204, 20, -194, 34)
    ctx.lineTo(-176, 38)
    ctx.lineTo(-170, 56)
    ctx.closePath()
    const cg = ctx.createLinearGradient(0, 16, 0, 58)
    cg.addColorStop(0, '#E7F0F7')
    cg.addColorStop(1, '#B0C4D4')
    ctx.fillStyle = cg
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 2
    ctx.stroke()
    /* 车窗 */
    ctx.beginPath()
    ctx.moveTo(-270, 34)
    ctx.quadraticCurveTo(-260, 23, -244, 23)
    ctx.lineTo(-228, 23)
    ctx.lineTo(-230, 35)
    ctx.closePath()
    ctx.fillStyle = '#B3E5FC'
    ctx.fill()
    ctx.beginPath()
    ctx.moveTo(-224, 23)
    ctx.lineTo(-214, 23)
    ctx.quadraticCurveTo(-203, 25, -197, 35)
    ctx.lineTo(-224, 35)
    ctx.closePath()
    ctx.fill()
    ctx.fillStyle = '#B3E5FC'
    ctx.fill()
    /* 车灯 */
    ctx.beginPath()
    ctx.arc(-172, 44, 3.4, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF176'
    ctx.fill()
    /* 车轮 */
    for (const wx of [-254, -192]) {
      ctx.beginPath()
      ctx.arc(wx, 56, 9.5, 0, Math.PI * 2)
      ctx.fillStyle = '#263238'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(wx, 56, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#90A4AE'
      ctx.fill()
    }
    ctx.restore()

    /* 声源处措施徽标 */
    if (stage >= 0) {
      if (act.source) {
        tag(ctx, -296, 2, '消声器 / 禁鸣 ✓', { bg: '#E8F5E9', stroke: '#66BB6A', color: '#1B5E20', fs: 8.4, h: 18, padX: 7 })
      } else {
        tag(ctx, -266, 2, '未防治', { bg: '#ECEFF1', stroke: '#B0BEC5', color: '#546E7A', fs: 8.4, h: 18, padX: 7 })
      }
    }
  }
  lbl(ctx, '噪声源（汽车）', -228, 76, { fs: 9.4, weight: 700, color: '#37474F', align: 'center' })

  /* 隔音墙（传播中） */
  if (act.path) {
    const bx = -44
    const by = -58
    const bw = 32
    const bh = 120
    /* 顶部绿化 */
    ctx.beginPath()
    ctx.arc(bx + 6, by - 4, 8, 0, Math.PI * 2)
    ctx.arc(bx + 16, by - 7, 10, 0, Math.PI * 2)
    ctx.arc(bx + 27, by - 4, 8, 0, Math.PI * 2)
    ctx.fillStyle = '#81C784'
    ctx.fill()
    rr(ctx, bx, by, bw, bh, 3)
    const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0)
    bg.addColorStop(0, '#B0BEC5')
    bg.addColorStop(0.5, '#78909C')
    bg.addColorStop(1, '#546E7A')
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = '#37474F'
    ctx.lineWidth = 1.6
    ctx.stroke()
    /* 砖缝 */
    ctx.save()
    ctx.clip()
    ctx.strokeStyle = 'rgba(38,50,56,0.35)'
    ctx.lineWidth = 1
    for (let y = by + 18; y < by + bh; y += 18) {
      ctx.beginPath()
      ctx.moveTo(bx, y)
      ctx.lineTo(bx + bw, y)
      ctx.stroke()
    }
    for (let y = by, r = 0; y < by + bh; y += 18, r++) {
      const off = r % 2 === 0 ? 10 : 21
      ctx.beginPath()
      ctx.moveTo(bx + off, y)
      ctx.lineTo(bx + off, y + 18)
      ctx.stroke()
    }
    ctx.restore()
    lbl(ctx, '隔音墙 / 绿化带', -28, 76, { fs: 9.2, weight: 700, color: '#1565C0', align: 'center' })
  } else {
    dashedSlot(ctx, -44, -58, 32, 120, 4, '')
    lbl(ctx, '隔音墙（未设置）', -28, 76, { fs: 8.8, weight: 600, color: '#90A4AE', align: 'center' })
  }

  /* 人耳（接收处） */
  {
    /* 肩膀 */
    ctx.beginPath()
    ctx.moveTo(220, floorY)
    ctx.quadraticCurveTo(224, 46, 246, 46)
    ctx.lineTo(260, 46)
    ctx.quadraticCurveTo(280, 46, 284, floorY)
    ctx.closePath()
    ctx.fillStyle = '#5C6BC0'
    ctx.fill()
    ctx.strokeStyle = '#303F9F'
    ctx.lineWidth = 1.5
    ctx.stroke()
    /* 头（侧脸朝左） */
    ctx.beginPath()
    ctx.arc(252, 20, 33, 0, Math.PI * 2)
    ctx.fillStyle = '#FFE0B2'
    ctx.fill()
    ctx.strokeStyle = '#5D4037'
    ctx.lineWidth = 2
    ctx.stroke()
    /* 头发 */
    ctx.beginPath()
    ctx.arc(252, 20, 33, Math.PI * 1.08, Math.PI * 1.98)
    ctx.quadraticCurveTo(262, 4, 246, 10)
    ctx.closePath()
    ctx.fillStyle = '#4E342E'
    ctx.fill()
    /* 耳朵与眼睛、嘴 */
    ctx.beginPath()
    ctx.ellipse(234, 24, 6, 9, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#FFCCBC'
    ctx.fill()
    ctx.strokeStyle = '#8D6E63'
    ctx.lineWidth = 1.3
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(226, 17, 2, 0, Math.PI * 2)
    ctx.fillStyle = '#37474F'
    ctx.fill()
    ctx.beginPath()
    ctx.arc(228, 33, 6, 0.15, Math.PI * 0.75)
    ctx.strokeStyle = '#8D6E63'
    ctx.lineWidth = 1.5
    ctx.stroke()

    /* 耳罩（人耳处措施） */
    if (act.ear) {
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(252, 18, 34, 35, 0, Math.PI * 1.06, Math.PI * 1.94)
      ctx.strokeStyle = '#2E7D32'
      ctx.lineWidth = 6.5
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(252, 18, 34, 35, 0, Math.PI * 1.1, Math.PI * 1.9)
      ctx.strokeStyle = '#81C784'
      ctx.lineWidth = 1.8
      ctx.stroke()
      rr(ctx, 216, 5, 24, 40, 10)
      const eg = ctx.createLinearGradient(216, 0, 240, 0)
      eg.addColorStop(0, '#43A047')
      eg.addColorStop(1, '#1B5E20')
      ctx.fillStyle = eg
      ctx.fill()
      ctx.strokeStyle = '#14421A'
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.beginPath()
      ctx.ellipse(230, 25, 6.5, 12, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#A5D6A7'
      ctx.fill()
      ctx.restore()
    }
  }
  lbl(ctx, '人耳（接收处）', 252, 76, { fs: 9.4, weight: 700, color: '#37474F', align: 'center' })

  /* 接收处读数框 */
  if (stage >= 0) {
    const lv = levelInfo(Math.round(db))
    rr(ctx, 128, -80, 172, 42, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.95)'
    ctx.fill()
    ctx.strokeStyle = lv.color
    ctx.lineWidth = 1.6
    ctx.stroke()
    lbl(ctx, '接收处', 140, -66, { fs: 8.6, weight: 700, color: '#78909C' })
    lbl(ctx, lv.word, 140, -51, { fs: 10.5, weight: 800, color: lv.color })
    lbl(ctx, `${Math.round(db)} dB`, 290, -59, { fs: 21, weight: 800, color: lv.color, align: 'right' })
  }

  /* 公式/说明 */
  let formula = ''
  if (stage < 0) formula = '未采取任何防治措施：声波直接传到人耳，接收处 70 dB'
  else if (stage === 0) formula = '未防治：接收处 70 dB → 逐项采取声源处、传播中、人耳处的措施'
  else if (stage === 1) formula = '未防治 70 dB → 声源处 −10 dB → 接收处 60 dB'
  else if (stage === 2) formula = '未防治 70 → 声源处 60 → 传播中 −12 → 接收处 48 dB'
  else formula = '未防治 70 → 声源处 60 → 传播中 48 → 人耳处 −20 → 28 dB'
  lbl(ctx, formula, 0, 98, { fs: 10.8, weight: 800, color: '#37474F', align: 'center' })
  lbl(ctx, '数值为示例（约值）：消声/禁鸣 −10 dB，隔音板 −12 dB，耳罩 −20 dB；隔音墙只能减弱噪声，不能完全消除', 0, 116, {
    fs: 9.1, weight: 600, color: '#607D8B', align: 'center',
  })
  tagRight(ctx, 300, -166, '控制噪声的三条途径', {
    bg: '#E3F2FD', stroke: '#90CAF9', color: '#1565C0', fs: 9.6, h: 19,
  })
}

/** ④ 乐声也会成为噪声：同一段音乐，白天公园 vs 深夜窗外 */
function drawStepContext(ctx, st) {
  const tt = st.time
  const night = st.night
  const wave = u => Math.sin(Math.PI * 2 * 4 * u - tt * 2.6)
  const cards = [
    {
      x: -300, dark: false, active: !night, title: '白天 · 公园里', badge: '悦耳 · 乐声',
      badgeBg: '#E8F5E9', badgeSt: '#66BB6A', badgeC: '#1B5E20', titleC: '#0D47A1',
      bg0: '#EAF5FF', bg1: '#F7FBFF', border: '#90CAF9', foot: '听起来舒服、想听 → 乐声', footC: '#0D47A1',
    },
    {
      x: 8, dark: true, active: night, title: '深夜 23:00 · 窗外', badge: '扰民 · 噪声',
      badgeBg: '#FFEBEE', badgeSt: '#EF9A9A', badgeC: '#B71C1C', titleC: '#E3F2FD',
      bg0: '#1C2740', bg1: '#111A2E', border: '#3A4A6B', foot: '吵得人睡不着 → 妨碍休息，属于噪声', footC: '#FFCC80',
    },
  ]
  const CW = 292
  const CY = -136
  const CH = 204

  for (const c of cards) {
    const { x } = c
    ctx.save()
    ctx.globalAlpha = st.running || st.done ? (c.active ? 1 : 0.52) : 0.88
    rr(ctx, x, CY, CW, CH, 10)
    const bg = ctx.createLinearGradient(0, CY, 0, CY + CH)
    bg.addColorStop(0, c.bg0)
    bg.addColorStop(1, c.bg1)
    ctx.fillStyle = bg
    ctx.fill()
    ctx.strokeStyle = c.active ? (c.dark ? '#7986CB' : '#64B5F6') : c.border
    ctx.lineWidth = c.active ? 1.9 : 1.1
    ctx.stroke()
    lbl(ctx, c.title, x + 16, CY + 17, { fs: 12.2, weight: 800, color: c.titleC })
    tagRight(ctx, x + CW - 10, CY + 6, c.badge, {
      bg: c.badgeBg, stroke: c.badgeSt, color: c.badgeC, fs: 8.6, h: 19, padX: 8,
    })

    /* 场景插画区 */
    const iy0 = CY + 34
    const ih = 96
    if (!c.dark) {
      /* 白天：太阳、云、树、地面、岸边收音机 */
      ctx.save()
      ctx.beginPath()
      ctx.arc(x + 48, iy0 + 22, 12, 0, Math.PI * 2)
      ctx.fillStyle = '#FFD54F'
      ctx.fill()
      ctx.strokeStyle = '#F9A825'
      ctx.lineWidth = 1.4
      ctx.stroke()
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4
        ctx.beginPath()
        ctx.moveTo(x + 48 + Math.cos(a) * 16, iy0 + 22 + Math.sin(a) * 16)
        ctx.lineTo(x + 48 + Math.cos(a) * 21, iy0 + 22 + Math.sin(a) * 21)
        ctx.strokeStyle = '#F9A825'
        ctx.lineWidth = 1.6
        ctx.stroke()
      }
      /* 云 */
      ctx.fillStyle = '#FFFFFF'
      for (const [dx, dy, r] of [[x + 138, iy0 + 20, 9], [x + 150, iy0 + 16, 11], [x + 163, iy0 + 20, 8]]) {
        ctx.beginPath()
        ctx.arc(dx, dy, r, 0, Math.PI * 2)
        ctx.fill()
      }
      /* 树 */
      rr(ctx, x + 234, iy0 + 44, 8, 34, 3)
      ctx.fillStyle = '#8D6E63'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 238, iy0 + 34, 21, 0, Math.PI * 2)
      ctx.arc(x + 224, iy0 + 44, 13, 0, Math.PI * 2)
      ctx.arc(x + 252, iy0 + 44, 13, 0, Math.PI * 2)
      ctx.fillStyle = '#81C784'
      ctx.fill()
      /* 草地 */
      rr(ctx, x + 14, iy0 + 70, CW - 28, 20, 6)
      ctx.fillStyle = '#C8E6C9'
      ctx.fill()
      /* 长椅 */
      rr(ctx, x + 150, iy0 + 62, 56, 7, 2)
      ctx.fillStyle = '#A1887F'
      ctx.fill()
      ctx.fillRect(x + 156, iy0 + 69, 4, 10)
      ctx.fillRect(x + 196, iy0 + 69, 4, 10)
      /* 便携收音机 */
      rr(ctx, x + 66, iy0 + 58, 40, 24, 5)
      ctx.fillStyle = '#455A64'
      ctx.fill()
      ctx.strokeStyle = '#263238'
      ctx.lineWidth = 1.4
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + 78, iy0 + 70, 7, 0, Math.PI * 2)
      ctx.fillStyle = '#90A4AE'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 96, iy0 + 65, 2.6, 0, Math.PI * 2)
      ctx.fillStyle = '#FFD54F'
      ctx.fill()
      /* 音符 */
      ctx.save()
      ctx.fillStyle = '#1565C0'
      ctx.font = `800 15px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('♪', x + 118, iy0 + 46 + Math.sin(tt * 3) * 1.5)
      ctx.fillText('♫', x + 134, iy0 + 34 + Math.sin(tt * 3 + 1) * 1.5)
      ctx.restore()
      ctx.restore()
    } else {
      /* 夜晚：星空、月亮、楼房窗户里睡着的人、窗外音箱 */
      ctx.save()
      rr(ctx, x + 12, iy0, CW - 24, ih, 7)
      ctx.fillStyle = '#0D1528'
      ctx.fill()
      /* 星星 */
      for (const [sx, sy, rr0] of [[x + 40, iy0 + 14, 1.2], [x + 72, iy0 + 26, 1], [x + 100, iy0 + 12, 1.3], [x + 192, iy0 + 18, 1.1], [x + 60, iy0 + 44, 0.9]]) {
        ctx.beginPath()
        ctx.arc(sx, sy, rr0, 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(255,255,255,0.8)'
        ctx.fill()
      }
      /* 月亮 */
      ctx.beginPath()
      ctx.arc(x + 62, iy0 + 26, 12, 0, Math.PI * 2)
      ctx.fillStyle = '#FFF59D'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 67, iy0 + 22, 10.5, 0, Math.PI * 2)
      ctx.fillStyle = '#0D1528'
      ctx.fill()
      /* 地面 */
      ctx.fillStyle = '#1B2842'
      ctx.fillRect(x + 12, iy0 + 78, CW - 24, ih - 78)
      /* 楼房与窗户 */
      rr(ctx, x + 140, iy0 + 10, 122, 88, 4)
      ctx.fillStyle = '#243252'
      ctx.fill()
      ctx.strokeStyle = '#3D5080'
      ctx.lineWidth = 1.4
      ctx.stroke()
      /* 亮灯的窗（向外透出光） */
      rr(ctx, x + 158, iy0 + 22, 86, 58, 3)
      ctx.fillStyle = '#FFE082'
      ctx.fill()
      ctx.strokeStyle = '#5D4037'
      ctx.lineWidth = 2.2
      ctx.stroke()
      /* 窗内：床、枕头、熟睡的人（被光映成剪影） */
      rr(ctx, x + 164, iy0 + 56, 74, 20, 3)
      ctx.fillStyle = '#8D6E63'
      ctx.fill()
      rr(ctx, x + 166, iy0 + 50, 22, 12, 4)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 202, iy0 + 51, 8, 0, Math.PI * 2)
      ctx.fillStyle = '#5D4037'
      ctx.fill()
      ctx.beginPath()
      ctx.arc(x + 208, iy0 + 58, 15, Math.PI, Math.PI * 2)
      ctx.lineTo(x + 238, iy0 + 74)
      ctx.lineTo(x + 188, iy0 + 74)
      ctx.closePath()
      ctx.fillStyle = '#5C6BC0'
      ctx.fill()
      /* 窗棂 */
      ctx.beginPath()
      ctx.moveTo(x + 158, iy0 + 51)
      ctx.lineTo(x + 244, iy0 + 51)
      ctx.moveTo(x + 201, iy0 + 22)
      ctx.lineTo(x + 201, iy0 + 80)
      ctx.strokeStyle = 'rgba(93,64,55,0.75)'
      ctx.lineWidth = 2.4
      ctx.stroke()
      /* 窗外音箱/收音机 */
      rr(ctx, x + 40, iy0 + 58, 34, 22, 4)
      ctx.fillStyle = '#37474F'
      ctx.fill()
      ctx.strokeStyle = '#90A4AE'
      ctx.lineWidth = 1.2
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x + 52, iy0 + 69, 6, 0, Math.PI * 2)
      ctx.fillStyle = '#78909C'
      ctx.fill()
      /* 音符与声波 */
      ctx.save()
      ctx.fillStyle = '#90CAF9'
      ctx.font = `800 14px ${FONT}`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('♪', x + 86, iy0 + 50 + Math.sin(tt * 3) * 1.5)
      ctx.fillText('♪', x + 104, iy0 + 38 + Math.sin(tt * 3 + 1) * 1.5)
      ctx.restore()
      /* Z z z */
      ctx.save()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '800 11px "Comic Sans MS", sans-serif'
      ctx.fillText('z', x + 222, iy0 + 34 + Math.sin(tt * 2) * 1.2)
      ctx.font = '800 9px "Comic Sans MS", sans-serif'
      ctx.fillText('z', x + 232, iy0 + 27 + Math.sin(tt * 2 + 1) * 1.2)
      ctx.restore()
      ctx.restore()
    }

    /* 波形条：同一段音乐，波形完全相同（都规则） */
    const wy = 10
    rr(ctx, x + 14, wy, CW - 28, 38, 6)
    ctx.fillStyle = c.dark ? 'rgba(8,16,32,0.72)' : 'rgba(255,255,255,0.82)'
    ctx.fill()
    ctx.strokeStyle = c.dark ? '#3A4A6B' : '#BBDEFB'
    ctx.lineWidth = 1
    ctx.stroke()
    drawTrace(ctx, x + 22, wy + 8, 112, 24, wave, 9, { color: c.dark ? '#6FD3FF' : '#1565C0', lw: 1.9, glow: false, n: 120 })
    lbl(ctx, '同一段音乐 · 波形规则', x + CW - 18, wy + 13, { fs: 8.2, weight: 700, color: c.dark ? '#90CAF9' : '#1565C0', align: 'right' })
    lbl(ctx, '有固定频率和周期', x + CW - 18, wy + 26, { fs: 7.8, weight: 600, color: c.dark ? '#7E96BF' : '#607D8B', align: 'right' })

    /* 卡片脚注 */
    lbl(ctx, c.foot, x + CW / 2, CY + CH - 14, { fs: 9.4, weight: 800, color: c.footC, align: 'center' })
    ctx.restore()
  }

  lbl(ctx, '同一个声音：白天在公园里是乐声，深夜在窗外吵醒人就成了噪声', 0, 88, {
    fs: 11, weight: 800, color: '#37474F', align: 'center',
  })
  lbl(ctx, '环境保护角度：凡是妨碍人们正常休息、学习和工作的声音，以及对人们要听的声音产生干扰的声音，都属于噪声', 0, 107, {
    fs: 9.6, weight: 700, color: '#37474F', align: 'center',
  })
  lbl(ctx, '所以，乐音在特定场合也可能成为噪声——判断是不是噪声，要看它是否干扰了人们', 0, 124, {
    fs: 9.1, weight: 600, color: '#607D8B', align: 'center',
  })
  tagRight(ctx, 300, -166, '环境保护角度：看它是否干扰人们', {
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
  ctx.fillText('噪声的防治 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStepSource(ctx, st)
  else if (step === 1) drawStepDb(ctx, st)
  else if (step === 2) drawStepControl(ctx, st)
  else drawStepContext(ctx, st)

  const sum = summaryText(step, st)
  /* 长句自动缩小字号，保证文字留在胶囊内（上限 586） */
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

  ctx.restore()
}

/* ================= React 组件 ================= */

export default function SoundNoiseScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createNoiseTone()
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
        if (!tn) {
          tone.stop()
        } else if (tn.kind === 'noise') {
          tone.setTone('sine', 440, 0)
          tone.setNoise(tn.level, tn.cutoff)
        } else {
          tone.setNoise(0)
          tone.setTone(tn.type || 'sine', tn.freq, tn.level)
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.phase ?? -1}|${st.idx ?? -1}|${Math.round(st.db ?? -1)}|${st.stage ?? -1}|${st.night ? 1 : 0}|${Math.round((st.growTone || 0) * 20)}|${Math.round((st.growNoise || 0) * 20)}`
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
    '▶ 先听音叉，再听电钻',
    '▶ 用声级计测四种声音',
    '▶ 演示三种控制噪声的途径',
    '▶ 听同一段音乐的白天与深夜',
  ]
  const PRIMARY_RUN = [
    '音叉 → 电钻，听一听、看波形…',
    '40 → 60 → 80 → 95 dB，正在测量…',
    '未防治 → 声源处 → 传播中 → 人耳处…',
    '白天公园 → 深夜窗外…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const dbR = Math.round(st.db || 0)
  const usedMeasures = step === 2 ? st.active : { source: false, path: false, ear: false }
  const usedTxt = ['source', 'path', 'ear'].filter(k => usedMeasures[k]).map(k => MEASURE_MAP[k].short).join(' + ') || '未使用'
  const liveItems = step === 0
    ? [
      ['音叉', st.growTone > 0.01 ? '波形规则 · 乐音' : '待发声', st.growTone > 0.01 ? '#1565C0' : '#78909C'],
      ['电钻', st.growNoise > 0.01 ? '波形杂乱 · 噪声' : '待发声', st.growNoise > 0.01 ? '#D84315' : '#78909C'],
      ['物理角度', '无规则振动→噪声', '#6A1B9A'],
    ]
    : step === 1
      ? [
        ['当前声级', st.idx >= 0 ? `${st.db.toFixed(0)} dB` : '—', st.idx >= 0 ? levelInfo(dbR).color : '#78909C'],
        ['理想安静', '30~40 dB', '#2E7D32'],
        ['0 dB', '听觉下限，不是无声', '#1565C0'],
      ]
      : step === 2
        ? [
          ['接收处声级', st.stage >= 0 ? `${Math.round(st.db)} dB` : '—', st.stage >= 0 ? levelInfo(Math.round(st.db)).color : '#78909C'],
          ['已用措施', usedTxt, '#6A1B9A'],
          ['结论', '声源处·传播中·人耳处', '#2E7D32'],
        ]
        : [
          ['白天 · 公园', '乐声', st.night ? '#78909C' : '#1565C0'],
          ['深夜 · 窗外', '噪声（扰民）', st.night ? '#C62828' : '#78909C'],
          ['关键', '是否干扰人们', '#6A1B9A'],
        ]

  const footNote = step === 0
    ? '物理学角度：发声体做无规则振动时发出的声音叫噪声'
    : step === 1
      ? '0 dB 是听觉下限（不是没有声音）；50 休息、70 工作学习、90 听力保护'
      : step === 2
        ? '隔音墙只能减弱不能完全消除；耳罩是防止噪声进入人耳；数值为示例约值'
        : '环境保护角度：妨碍人们正常休息、学习和工作，或干扰要听声音的，都是噪声'

  const title = '噪声的防治'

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
        <NbSoundNoiseLab key={labKey} />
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
                <div style={styles.panelTitle}>🔊 噪声的防治</div>
                <div style={styles.panelSub}>噪声来源 · 分贝 dB · 控制噪声三途径 · 环保角度</div>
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