/**
 * SoundDopplerScene.jsx — 「多普勒效应」声学场景（Tab1 四步墨线演示 + Tab2 自己动手）
 *
 * Tab1 四步（620×380，卡片 600×200 + 底部三卡 + 文本 + 汇总胶囊）：
 *   ① 声源静止：同心圆波前，各方向 λ 相同 → 观察者都听到 f₀（音调不变）
 *   ② 声源运动（v_s = 60 m/s）：波前被“追”密/“甩”疏 → 前方 λ′ = 0.56 m、f′ = 607.1 Hz；后方 λ″ = 0.80 m、f′ = 425.0 Hz
 *   ③ 速度扫描（v_s：0 → 120 m/s）：f′–v_s 曲线，趋近 f′ 升到 772.7 Hz、远离 f′ 降到 369.6 Hz
 *   ④ 驶过瞬间：60 m/s 驶过静止观察者，f′ 从 607.1 Hz 突降到 425.0 Hz（警笛音调骤降）
 *   音效：由 dopplerTone 的单路正弦振荡器按“接收频率 f′”真实频率播放。
 *
 * 物理口径统一 v = 340 m/s（约 15 ℃ 空气），f₀ = 500 Hz（λ₀ = 0.68 m）。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundDopplerLab from './NbSoundDopplerLab'
import { createDopplerTone } from './dopplerTone'
import { chip } from './brownianRig'
import { V_SOUND, oneDimFreq, oneDimWavelength } from './dopplerModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'
const MONO = 'Consolas, "Courier New", monospace'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'

const F0 = 500 // Hz
const VS = 60 // m/s
const VS_MAX = 120 // m/s
const F_APP = oneDimFreq(F0, VS, true) // 607.14 Hz
const F_REC = oneDimFreq(F0, VS, false) // 425.00 Hz
const LAM_APP = oneDimWavelength(F0, VS, true) // 0.56 m
const LAM_REC = oneDimWavelength(F0, VS, false) // 0.80 m
const F_APP_MAX = oneDimFreq(F0, VS_MAX, true) // 772.73 Hz
const F_REC_MIN = oneDimFreq(F0, VS_MAX, false) // 369.57 Hz
const DUR = [6.2, 6.4, 6.8, 6.2]
const PASS_T = DUR[3] / 2 // 3.1 s：小车驶过观察者的时刻

const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 静止', name: '① 声源静止：同心圆波前，音调不变' },
  { short: '② 运动', name: '② 声源运动：前密后疏，前高后低' },
  { short: '③ 调速', name: '③ 速度越大，频移越大' },
  { short: '④ 驶过', name: '④ 驶过瞬间：音调骤降' },
]

const LESSON = {
  purpose: '通过观察声源静止与运动时的波前分布、比较观察者接收到的频率，理解多普勒效应：声源与观察者相对运动时，观察者接收到的频率与声源频率不同（趋近时变高、远离时变低），而声源本身的频率不变。',
  principle: '声源每发出一个波，就以声速 v = 340 m/s 向外扩散一个波前。声源静止时波前是同心圆，间距 λ = v/f₀。声源运动时，前方声源“追着”波前走，波长被压缩为 λ′ = (v − v_s)/f₀，f′ = v/λ′ = f₀·v/(v − v_s) > f₀；后方波前被“甩开”，λ″ = (v + v_s)/f₀，f′ = f₀·v/(v + v_s) < f₀。声源驶过观察者正前方（连线与速度垂直）瞬间，cosθ = 0，f′ = f₀；之后由趋近变为远离，f′ 从高值突降到低值。',
  apparatus: '多普勒效应演示模型（声源 + 波前动画 + 观察者 A/B）与真实频率音效；实验用：2.40 m 刻度滑轨、电动发声小车（车载小扬声器，f₀ 可调）、探测麦克风 M（置于轨道前侧 0.20 m，位置 x_M 可调）、数字频率计。',
}

const HANDS_ON = {
  goal: '装配「多普勒效应实验台」，让发声小车沿 2.40 m 轨道匀速驶过探测麦克风 M，观察数字频率计读数 f′ 的变化，验证 f′ = f₀·v/(v − v_s·cosθ)：趋近时 f′ > f₀（音调变高），经过最近点时 f′ = f₀，驶离后 f′ < f₀（音调变低）。',
  apparatus: '① 直线滑轨（1.20 m 半边刻度，全长 2.40 m，分度 0.10 m）；② 电动发声小车（车载小扬声器，发 f₀ 单频声，车头红灯闪烁）；③ 探测麦克风 M（置于轨道前侧 0.20 m，可调位置 x_M）；④ 数字频率计（接麦克风，显示接收频率 f′，精度 0.1 Hz）。',
  steps: [
    '按顺序装配：直线滑轨 → 发声小车 → 探测麦克风 M → 数字频率计（点橙色按钮，或直接点画布上亮着的虚线框）。',
    '先不改参数，直接点「▶ 启动小车」：小车 9 s 慢动走完 2.40 m 轨道（画面慢动示意），听音调如何随小车位置变化，看频率计 f′ 与顶部 f′–x_s 曲线。',
    '拖动「麦克风位置 x_M」滑块，把 M 移到轨道中点（x_M = 0）、左端外侧或右端外侧，重新启动小车，比较驶近/驶离的频率。',
    '改「声源频率 f₀」（300~800 Hz）与「声源速度 v_s」（20~120 m/s），再做一次，看看 v_s 越大频移是否越明显。',
  ],
  note: '画面采用俯视写实实验台：1 m = 110 px，轨道 2.40 m、麦克风前侧偏置 0.20 m 按此比例绘制；发声小车与麦克风为示意放大图标；波前圆环间距与 f′ 均按真实公式计算，小车 9 s 走完全程为慢动示意（非真实时间）。v = 340 m/s（约 15 ℃ 空气）；为便于观察，模拟取 v_s = 20~120 m/s，实际声源速度必须小于声速 v。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」，观察声源静止时发出的波前：一圈圈同心圆向外扩散。',
    '看两侧观察者 A、B 的读数：两侧接收频率都等于 f₀ = 500 Hz。',
    '听音效：平稳的 500 Hz，音调没有任何变化。',
  ],
  [
    '点击「▶ 演示」，观察声源向右运动时发出的波前：前方（右）被压密，后方（左）被甩疏。',
    '先看 / 听前方观察者 A：波前变密 λ′ = 0.56 m → f′ = 607.1 Hz，音调变高。',
    '再看 / 听后方观察者 B：波前变疏 λ″ = 0.80 m → f′ = 425.0 Hz，音调变低。',
    '注意：声源本身发出的频率始终是 f₀ = 500 Hz，没有改变。',
  ],
  [
    '点击「▶ 演示」，声源速度 v_s 将从 0 增大到 120 m/s（扫描两遍：先听趋近 A，再听远离 B）。',
    '盯住右侧 f′–v_s 曲线：趋近曲线（红）一路上升到 772.7 Hz；远离曲线（蓝）一路下降到 369.6 Hz。',
    '听音调：趋近时越来越高，远离时越来越低 —— v_s 越大频移越明显。',
    '思考：v_s → v 时趋近的 f′ 会怎样？（趋于无穷大，公式失去意义 —— 所以声源速度必须小于声速。）',
  ],
  [
    '点击「▶ 演示」，声源以 60 m/s 匀速从观察者左侧驶向右侧。',
    '驶近时：f′ = f₀·v/(v − v_s) = 607.1 Hz，音调偏高。',
    '驶过瞬间：f′ 从 607.1 Hz 突降到 f′ = f₀·v/(v + v_s) = 425.0 Hz，音调骤然变低。',
    '联系生活：救护车、警车鸣笛驶过时“高 → 低”的变化，就是多普勒效应。',
  ],
]

const STEP_NOTES = [
  ['声源静止时各方向波长相同，观察者接收频率 = 声源频率。', 'λ = v/f₀ = 340/500 = 0.68 m，各方向同位。'],
  ['前方观察者相对声源“迎面”接收波前（单位时间接收的波数变多），后方观察者“躲避”波前（单位时间接收的波数变少）。', '注意声源本身频率 f₀ = 500 Hz 没有改变。'],
  ['f′前 = f₀·v/(v − v_s) 与 f′后 = f₀·v/(v + v_s) 只在观察者位于轨道延长线（声源正对/背对）时成立。', 'v_s 越接近声速 v，趋近的 f′ 越大；实际声源速度必须小于声速。'],
  ['声源频率 f₀ 始终为 500 Hz；观察者听到的是接收频率 f′。', '驶过瞬间是“趋近 → 远离”的切换，所以音调骤降而非渐变。'],
]

const CONCLUSION = [
  '声源静止：波前是同心圆，各方向 λ = v/f₀ = 0.68 m，观察者接收频率 f′ = f₀ = 500 Hz —— 音调不变。',
  '声源运动：前方波前被追密 λ′ = (v − v_s)/f₀ = 0.56 m，f′ = f₀·v/(v − v_s) = 607.1 Hz（变高）；后方被甩疏 λ″ = (v + v_s)/f₀ = 0.80 m，f′ = f₀·v/(v + v_s) = 425.0 Hz（变低）。声源频率 f₀ 本身不变。',
  `v_s 越大频移越大：v_s 从 0 → 120 m/s，趋近 f′ 从 500 Hz 升到 ${F_APP_MAX.toFixed(1)} Hz，远离 f′ 从 500 Hz 降到 ${F_REC_MIN.toFixed(1)} Hz；v_s 越接近声速 v，趋近的 f′ 越大。`,
  '声源驶过静止观察者：驶近 f′ = 607.1 Hz（音调高）→ 驶过瞬间骤降到 f′ = 425.0 Hz（音调低）。这就是多普勒效应：声源频率未变，观察者接收到的频率随相对运动改变。',
]

/* ---------- 步骤③：v_s 扫描（阶段 A 从 0→120，阶段 B 再从 0→120） ---------- */
function step2Vs(tt) {
  if (tt < 0.3) return 0
  if (tt < 3.45) return VS_MAX * clamp01((tt - 0.3) / 3.0)
  return VS_MAX * clamp01((tt - 3.6) / 3.0)
}

function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done, events: [], hold: { on: false, f: F0, level: 0.16 }, vs: 0, scanPhase: 'A', passed: false }
  if (step === 0) {
    if (tt >= 0.3 && tt < 5.9) st.hold = { on: true, f: F0, level: 0.16 }
    st.events = [{ id: 'a', t: 0.3, kind: 'tick', level: 0.4 }]
  } else if (step === 1) {
    if (tt >= 0.3 && tt < 3.0) st.hold = { on: true, f: F_APP, level: 0.16 }
    else if (tt >= 3.2 && tt < 6.2) st.hold = { on: true, f: F_REC, level: 0.16 }
    st.events = [{ id: 'a', t: 0.3, kind: 'tick', level: 0.4 }, { id: 'b', t: 3.2, kind: 'tick', level: 0.4 }]
  } else if (step === 2) {
    const vs = step2Vs(tt)
    st.vs = vs
    st.scanPhase = tt < 3.5 ? 'A' : 'B'
    if (tt >= 0.3 && tt < 3.42) st.hold = { on: true, f: (F0 * V_SOUND) / (V_SOUND - vs), level: 0.16 }
    else if (tt >= 3.6 && tt < 6.7) st.hold = { on: true, f: (F0 * V_SOUND) / (V_SOUND + vs), level: 0.16 }
    st.events = [{ id: 'a', t: 0.3, kind: 'tick', level: 0.4 }, { id: 'b', t: 3.6, kind: 'tick', level: 0.4 }]
  } else {
    const passed = tt >= PASS_T
    st.passed = passed
    if (tt >= 0.3 && tt < PASS_T - 0.02) st.hold = { on: true, f: F_APP, level: 0.16 }
    else if (tt >= PASS_T && tt < 5.95) st.hold = { on: true, f: F_REC, level: 0.16 }
    st.events = [{ id: 'a', t: 0.3, kind: 'tick', level: 0.4 }, { id: 'b', t: PASS_T, kind: 'tick', level: 0.55 }]
  }
  return st
}

function summaryText(step, st) {
  const t = st.time
  if (step === 0) {
    if (!st.running && !st.done) return '声源静止（v_s = 0）时，观察者听到的频率和声源频率一样吗？点「▶ 演示」听一听'
    if (st.done) return '结论：声源静止时，各方向观察者接收到的频率都等于声源频率 f₀ = 500 Hz —— 音调不变'
    if (t < 0.3) return '声源静止：波前正以声速 v = 340 m/s 向外扩散…'
    return '声源静止（v_s = 0）：波前是一圈圈同心圆，λ = v/f₀ = 0.68 m（各方向相同）→ A、B 都听到 500 Hz'
  }
  if (step === 1) {
    if (!st.running && !st.done) return '声源以 v_s = 60 m/s 向右运动时，前方和后方的波前间距会怎样变化？点「▶ 演示」'
    if (st.done) return '结论：声源本身频率 f₀ = 500 Hz 不变，前方波长被压缩（0.56 m）、后方被拉长（0.80 m）→ 接收频率“前高后低”'
    if (t < 0.3) return '声源以 v_s = 60 m/s 向右运动，喷口持续发出 f₀ = 500 Hz 的声波…'
    if (t < 3.0) return `前方 A（趋近）：波前被追密 λ′ = (v − v_s)/f₀ = ${LAM_APP.toFixed(2)} m → f′ = ${F_APP.toFixed(1)} Hz（音调变高 ↑）`
    if (t < 3.2) return '换到后方观察者 B 听一听…'
    return `后方 B（远离）：波前被甩疏 λ″ = (v + v_s)/f₀ = ${LAM_REC.toFixed(2)} m → f′ = ${F_REC.toFixed(1)} Hz（音调变低 ↓）`
  }
  if (step === 2) {
    if (!st.running && !st.done) return '声源速度 v_s 越大，接收频率变化越明显吗？点「▶ 演示」看 f′–v_s 曲线'
    if (st.done) return `结论：v_s 越大频移越大 —— 趋近 f′ = f₀·v/(v − v_s) 升到 ${F_APP_MAX.toFixed(1)} Hz，远离 f′ = f₀·v/(v + v_s) 降到 ${F_REC_MIN.toFixed(1)} Hz`
    const vs = st.vs
    const fa = (F0 * V_SOUND) / (V_SOUND - vs)
    const fr = (F0 * V_SOUND) / (V_SOUND + vs)
    if (t < 0.3) return '声源速度 v_s 将从 0 增大到 120 m/s…'
    if (st.scanPhase === 'A') return `阶段 A（听趋近 A）：v_s = ${vs.toFixed(0)} m/s → f′前 = ${fa.toFixed(1)} Hz（音调越来越高 ↑）`
    return `阶段 B（听远离 B）：v_s = ${vs.toFixed(0)} m/s → f′后 = ${fr.toFixed(1)} Hz（音调越来越低 ↓）`
  }
  if (!st.running && !st.done) return '声源以 60 m/s 从观察者身边驶过：听到的音调会怎样变化？点「▶ 演示」听一听'
  if (st.done) return `结论：驶过瞬间音调从 ${F_APP.toFixed(1)} Hz 骤降到 ${F_REC.toFixed(1)} Hz —— 声源频率 f₀ = 500 Hz 没变，变的是接收频率 f′`
  if (t < 0.3) return '声源以 v_s = 60 m/s 向右匀速驶来…'
  if (!st.passed) return `驶近（趋近）：f′ = f₀·v/(v − v_s) = ${F_APP.toFixed(1)} Hz → 音调变高 ↑`
  if (t < PASS_T + 0.25) return '驶过观察者瞬间：由“趋近”变为“远离”，f′ 从 607.1 Hz 突降到 425.0 Hz！'
  return `驶离（远离）：f′ = f₀·v/(v + v_s) = ${F_REC.toFixed(1)} Hz → 音调变低 ↓`
}

/* ---------- 画布小工具 ---------- */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function tag(ctx, x, y, text, { bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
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
function card(ctx, x, y, w, h, { fill = '#FFFFFF', stroke = '#CFD8DC', lw = 1.3 } = {}) {
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.stroke()
}
function strokeCurve(ctx, x1, x2, N, fn) {
  ctx.beginPath()
  for (let i = 0; i <= N; i++) {
    const xx = x1 + ((x2 - x1) * i) / N
    const yy = fn(xx)
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
}
function threeCards(ctx, list) {
  const by = 76
  const bh = 40
  list.forEach((b, i) => {
    const x = -300 + i * 202
    rr(ctx, x, by, 196, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: b.fs || 7.6, weight: 600, color: '#546E7A' })
  })
}
/** 带白色小底的居中标签（波前/观察者旁标注） */
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', weight = 800, padX = 5 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
/** 小话筒图标（横放/竖放皆可，此处为麦克风胶囊 + 标记环） */
function micIcon(ctx, x, y, { ring = C_TEAL, clock = 0, letter = '' } = {}) {
  ctx.save()
  const pul = 1 + 0.08 * Math.sin(clock * 5)
  ctx.beginPath()
  ctx.arc(x, y, 12.5 * pul, 0, Math.PI * 2)
  ctx.strokeStyle = ring
  ctx.lineWidth = 1.9
  ctx.stroke()
  const g = ctx.createLinearGradient(x - 5, y - 8, x + 5, y + 8)
  g.addColorStop(0, '#90A4AE')
  g.addColorStop(0.5, '#546E7A')
  g.addColorStop(1, '#263238')
  rr(ctx, x - 4.8, y - 7.5, 9.6, 15, 4.4)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#ECEFF1'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(207,216,220,0.6)'
  ctx.lineWidth = 0.8
  for (const dy of [-3.6, -0.7, 2.2]) {
    ctx.beginPath()
    ctx.moveTo(x - 3, y + dy)
    ctx.lineTo(x + 3, y + dy)
    ctx.stroke()
  }
  if (letter) {
    rr(ctx, x + 10, y - 18.5, 14, 12, 3)
    ctx.fillStyle = 'rgba(10,16,20,0.85)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,160,185,0.5)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    lbl(ctx, letter, x + 17, y - 12.3, { color: '#FFFFFF', fs: 8, weight: 800, align: 'center', font: MONO })
  }
  ctx.restore()
}
/** 小扬声器声源图标（圆 + S + 可带声波弧） */
function speakerDot(ctx, x, y, { color = C_ORANGE, label = 'S', r = 8.5, arcs = 0, arcColor = C_RED, clock = 0 } = {}) {
  ctx.save()
  if (arcs > 0) {
    for (let i = 0; i < arcs; i++) {
      const ph = (clock * 1.4 + i * 0.5) % 1
      const rad = r + 4 + ph * 13
      ctx.beginPath()
      ctx.arc(x, y, rad, 0, Math.PI * 2)
      ctx.strokeStyle = arcColor
      ctx.globalAlpha = (1 - ph) * 0.55
      ctx.lineWidth = 1.4
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }
  const g = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, r)
  g.addColorStop(0, '#FFB74D')
  g.addColorStop(0.55, color)
  g.addColorStop(1, '#BF360C')
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, label, x, y + 0.3, { color: '#FFFFFF', fs: targetFs(r), weight: 800, align: 'center', font: MONO })
  ctx.restore()
}
function targetFs(r) {
  return r >= 11 ? 10 : r >= 7 ? 8 : 6.4
}

/* ============================================================
 * 步骤 ① 声源静止：同心圆波前，各方向 f′ = f₀
 * ============================================================ */
function drawStep0(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '声源静止（v_s = 0，f₀ = 500 Hz）：波前是一圈圈同心圆，各方向波长相同 λ = v/f₀ = 0.68 m', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  const t = st.time
  if (st.running || st.done) {
    if (t >= 0.3 && t < 5.9) lbl(ctx, '🔊 正在发声：平稳 500 Hz（音调不变）', 290, TOP + 15, { fs: 8, weight: 800, color: C_TEAL, align: 'right' })
    else if (st.done) lbl(ctx, '🔊 音效已结束', 290, TOP + 15, { fs: 8, weight: 800, color: '#90A4AE', align: 'right' })
  }

  /* 左：波前示意区 */
  const bx = -290
  const by = TOP + 28
  const bw = 372
  const bh = 152
  rr(ctx, bx, by, bw, bh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const sx = bx + bw / 2
  const sy = by + bh / 2
  ctx.save()
  rr(ctx, bx, by, bw, bh, 8)
  ctx.clip()
  /* 同心圆波前：spacing 22 px ≡ λ = 0.68 m；u_v = 40 px/s（慢动） */
  const baseR = (t * 40) % 22
  for (let k = 0; k < 5; k++) {
    const r = baseR + k * 22
    if (r < 2 || r > 112) continue
    const al = Math.max(0.1, 0.82 * (1 - r / 118))
    ctx.beginPath()
    ctx.arc(sx, sy, r, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(21,101,192,${al.toFixed(3)})`
    ctx.lineWidth = 1.7
    ctx.stroke()
  }
  ctx.restore()
  /* 声源 S */
  speakerDot(ctx, sx, sy, { label: 'S', r: 9 })
  chipTxt(ctx, 'S 静止', sx, sy + 46, { fs: 7.0, color: INK })
  /* 两侧观察者 A、B */
  const ax = sx + 150
  const bxm = sx - 150
  micIcon(ctx, ax, sy, { ring: C_TEAL, clock: t, letter: 'A' })
  micIcon(ctx, bxm, sy, { ring: C_TEAL, clock: t, letter: 'B' })
  chipTxt(ctx, 'A 前方', ax, sy - 26, { fs: 7.2, color: C_TEAL })
  chipTxt(ctx, 'f′ = 500 Hz', ax, sy + 26, { fs: 7.2, color: C_TEAL })
  chipTxt(ctx, 'B 后方', bxm, sy - 26, { fs: 7.2, color: C_TEAL })
  chipTxt(ctx, 'f′ = 500 Hz', bxm, sy + 26, { fs: 7.2, color: C_TEAL })

  /* 右：说明面板 */
  const px = 94
  const py = TOP + 28
  const pw = 196
  const ph = 152
  rr(ctx, px, py, pw, ph, 8)
  ctx.fillStyle = '#FFFDF7'
  ctx.fill()
  ctx.strokeStyle = '#E6D9B8'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '为什么音调不变？', px + 10, py + 14, { fs: 8.8, weight: 800, color: C_TEAL })
  const lines = [
    '• 波前：以声源为圆心的同心圆',
    '• 相邻波前间距 = λ = v/f₀ = 0.68 m',
    '• 声源每秒发 500 个波，观察者每秒也收 500 个',
    '• 各方向疏密相同 → 接收频率都等于 f₀',
  ]
  lines.forEach((s, i) => lbl(ctx, s, px + 10, py + 31 + i * 15.5, { fs: 7.1, weight: 600, color: '#455A64' }))
  lbl(ctx, 'f′ = v/λ = f₀ = 500 Hz', px + 10, py + 113, { fs: 11.5, weight: 800, color: C_TEAL })
  lbl(ctx, '接收频率 = 声源频率（音调不变）', px + 10, py + 131, { fs: 7.6, weight: 800, color: C_ORANGE })
  lbl(ctx, 'v_s = 0：波源相对观察者静止', px + 10, py + 144, { fs: 7.0, weight: 600, color: '#78909C' })

  threeCards(ctx, [
    { title: '波前形状', color: C_BLUE, t1: '以声源为圆心的同心圆，各方向间距相同' },
    { title: '波长与频率', color: C_TEAL, t1: 'λ = v/f₀ = 340/500 = 0.68 m；f′ = v/λ = f₀' },
    { title: '观察者 A、B', color: C_ORANGE, t1: '两侧接收频率都 = 500 Hz（音调不变）' },
  ])
  lbl(ctx, '波源静止：单位时间内发出的波数 = 观察者接收的波数 → 接收频率等于声源频率 f₀', 0, 131, { fs: 7.6, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ② 声源运动：前方波前被“追”密，后方被“甩”疏
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '声源以 v_s = 60 m/s 向右运动（f₀ = 500 Hz）：前方波前被“追”密，后方波前被“甩”疏', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  const t = st.time
  if (st.running || st.done) {
    if (t >= 0.3 && t < 3.0) lbl(ctx, '🔊 前方 A 听到 607 Hz（音调变高）', 290, TOP + 15, { fs: 8, weight: 800, color: C_RED, align: 'right' })
    else if (t >= 3.2 && t < 6.2) lbl(ctx, '🔊 后方 B 听到 425 Hz（音调变低）', 290, TOP + 15, { fs: 8, weight: 800, color: C_BLUE, align: 'right' })
    else if (t >= 3.0 && t < 3.2) lbl(ctx, '🔊 换到后方观察者 B…', 290, TOP + 15, { fs: 8, weight: 800, color: C_PURPLE, align: 'right' })
  }

  /* 左：波前示意区（380×152） */
  const bx = -290
  const by = TOP + 28
  const bw = 380
  const bh = 152
  rr(ctx, bx, by, bw, bh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const cy = by + bh / 2
  const xStart = bx + 44 // −246
  const xEnd = bx + 336 // 46
  const uS = (xEnd - xStart) / DUR[1] // 45.6 px/s（慢动）
  const uV = uS * (V_SOUND / VS) // 258.6 px/s
  const lamPx = 30 // 屏幕上 λ₀ = 0.68 m ≡ 30 px
  const tau = lamPx / uV
  const ta = Math.min(st.time, DUR[1])
  const xs = xStart + uS * ta

  ctx.save()
  rr(ctx, bx, by, bw, bh, 8)
  ctx.clip()
  /* 轨道虚线 */
  ctx.save()
  ctx.setLineDash([4, 4])
  ctx.strokeStyle = 'rgba(120,144,156,0.55)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(bx + 14, cy)
  ctx.lineTo(bx + bw - 14, cy)
  ctx.stroke()
  ctx.restore()
  /* 移动声源发出的波前圆：圆心为发射点，半径 = u_v·(t − t_e) */
  const maxR = 290
  const k0 = Math.max(0, Math.floor((ta - maxR / uV) / tau))
  const k1 = Math.floor(ta / tau)
  for (let k = k0; k <= k1; k++) {
    const te = k * tau
    const age = ta - te
    const r = uV * age
    if (r < 1.2 || r > maxR) continue
    const al = Math.max(0.05, 0.8 * (1 - r / (maxR + 20)))
    ctx.beginPath()
    ctx.arc(xStart + uS * te, cy, r, 0, Math.PI * 2)
    ctx.strokeStyle = `rgba(21,101,192,${al.toFixed(3)})`
    ctx.lineWidth = 1.5
    ctx.stroke()
  }
  ctx.restore()

  /* 观察者 A（前方，右端）、B（后方，左端） */
  const ax = bx + bw - 22
  const bxm = bx + 24
  micIcon(ctx, ax, cy, { ring: C_RED, clock: t, letter: 'A' })
  micIcon(ctx, bxm, cy, { ring: C_BLUE, clock: t, letter: 'B' })
  chipTxt(ctx, 'A 前方', ax, cy - 27, { fs: 7.0, color: C_RED })
  chipTxt(ctx, 'f′ = 607 Hz ↑', ax, cy + 27, { fs: 7.0, color: C_RED })
  chipTxt(ctx, 'B 后方', bxm, cy - 27, { fs: 7.0, color: C_BLUE })
  chipTxt(ctx, 'f′ = 425 Hz ↓', bxm, cy + 27, { fs: 7.0, color: C_BLUE })

  /* 移动的声源 S 与速度箭头 */
  speakerDot(ctx, xs, cy, { label: 'S', r: 8.5 })
  ctx.save()
  ctx.strokeStyle = C_ORANGE
  ctx.fillStyle = C_ORANGE
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(xs - 10, cy - 21)
  ctx.lineTo(xs + 20, cy - 21)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(xs + 27, cy - 21)
  ctx.lineTo(xs + 18, cy - 25)
  ctx.lineTo(xs + 18, cy - 17)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  chipTxt(ctx, 'v_s = 60 m/s →', xs, cy - 35, { fs: 6.8, color: C_ORANGE })

  /* 右：前方 A / 后方 B 两个结果块 */
  const px = 100
  const pw = 190
  rr(ctx, px, TOP + 28, pw, 70, 8)
  ctx.fillStyle = '#FFF5F5'
  ctx.fill()
  ctx.strokeStyle = '#FFCDD2'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '前方 A（趋近）：波前变密', px + 9, TOP + 42, { fs: 8.4, weight: 800, color: C_RED })
  lbl(ctx, 'λ′ = (v − v_s)/f₀ = 280/500 = 0.56 m', px + 9, TOP + 57, { fs: 7.1, weight: 600, color: '#455A64' })
  lbl(ctx, 'f′ = v/λ′ = f₀·v/(v − v_s)', px + 9, TOP + 72, { fs: 7.1, weight: 600, color: '#455A64' })
  lbl(ctx, `f′ = ${F_APP.toFixed(1)} Hz ↑（音调变高）`, px + 9, TOP + 89, { fs: 10, weight: 800, color: C_RED })

  rr(ctx, px, TOP + 104, pw, 70, 8)
  ctx.fillStyle = '#F3F8FF'
  ctx.fill()
  ctx.strokeStyle = '#BBDEFB'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '后方 B（远离）：波前变疏', px + 9, TOP + 118, { fs: 8.4, weight: 800, color: C_BLUE })
  lbl(ctx, 'λ″ = (v + v_s)/f₀ = 400/500 = 0.80 m', px + 9, TOP + 133, { fs: 7.1, weight: 600, color: '#455A64' })
  lbl(ctx, 'f′ = v/λ″ = f₀·v/(v + v_s)', px + 9, TOP + 148, { fs: 7.1, weight: 600, color: '#455A64' })
  lbl(ctx, `f′ = ${F_REC.toFixed(1)} Hz ↓（音调变低）`, px + 9, TOP + 165, { fs: 10, weight: 800, color: C_BLUE })

  threeCards(ctx, [
    { title: '前方（趋近）', color: C_RED, t1: '波前变密 λ′ = 0.56 m → f′ = 607.1 Hz（音调↑）' },
    { title: '后方（远离）', color: C_BLUE, t1: '波前变疏 λ″ = 0.80 m → f′ = 425.0 Hz（音调↓）' },
    { title: '声源本身', color: C_ORANGE, t1: 'f₀ = 500 Hz 不变，变的是波长和接收频率' },
  ])
  lbl(ctx, 'f′ = v/λ：趋近 f′ = f₀·v/(v − v_s) > f₀；远离 f′ = f₀·v/(v + v_s) < f₀（v = 340 m/s，f₀ = 500 Hz，v_s = 60 m/s）', 0, 131, { fs: 7.3, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 速度扫描：f′–v_s 曲线（v_s：0 → 120 m/s）
 * ============================================================ */
const F_MIN_PLOT = 340
const F_MAX_PLOT = 800

function drawStep2(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '声源速度 v_s 从 0 增大到 120 m/s（f₀ = 500 Hz）：v_s 越大，趋近时 f′ 越高、远离时 f′ 越低', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  const t = st.time
  const vs = st.vs || 0
  const fApp = (F0 * V_SOUND) / (V_SOUND - vs)
  const fRec = (F0 * V_SOUND) / (V_SOUND + vs)
  if (st.running || st.done) {
    if (t >= 0.3 && t < 3.42) lbl(ctx, '🔊 趋近 A：音调随 v_s 升高 ↑', 290, TOP + 15, { fs: 8, weight: 800, color: C_RED, align: 'right' })
    else if (t >= 3.6 && t < 6.7) lbl(ctx, '🔊 远离 B：音调随 v_s 降低 ↓', 290, TOP + 15, { fs: 8, weight: 800, color: C_BLUE, align: 'right' })
    else if (st.done) lbl(ctx, '🔊 音效已结束', 290, TOP + 15, { fs: 8, weight: 800, color: '#90A4AE', align: 'right' })
  }

  /* 左：实时数值面板 */
  const lx = -290
  const ly = TOP + 28
  const lw = 326
  const lh = 152
  rr(ctx, lx, ly, lw, lh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '声源速度', lx + 12, ly + 15, { fs: 8, weight: 700, color: '#546E7A' })
  lbl(ctx, `v_s = ${vs.toFixed(0)} m/s`, lx + 12, ly + 34, { fs: 14, weight: 800, color: C_BLUE, font: MONO })
  lbl(ctx, '约束：v_s < v = 340 m/s', lx + lw - 12, ly + 34, { fs: 7.2, weight: 600, color: '#90A4AE', align: 'right' })
  /* 速度条 */
  const spX = lx + 12
  const spW = 300
  const spY = ly + 47
  rr(ctx, spX, spY, spW, 8, 4)
  ctx.fillStyle = '#DDE5ED'
  ctx.fill()
  if (vs > 0.2) {
    rr(ctx, spX, spY, Math.max(4, (spW * vs) / VS_MAX), 8, 4)
    ctx.fillStyle = C_BLUE
    ctx.fill()
  }
  for (const tick of [0, 60, 120]) {
    const tx = spX + (spW * tick) / VS_MAX
    lbl(ctx, `${tick}`, tx, spY + 14, { fs: 6.8, weight: 700, color: '#78909C', align: tick === 120 ? 'right' : tick === 0 ? 'left' : 'center', font: MONO })
  }
  /* 阶段提示 */
  if (st.running || st.done) {
    const isA = st.scanPhase === 'A'
    lbl(ctx, isA ? '阶段 A：听趋近观察者 A 的声音 → 音调越来越高 ↑' : '阶段 B：听远离观察者 B 的声音 → 音调越来越低 ↓', lx + 12, ly + 74, { fs: 8.0, weight: 800, color: isA ? C_RED : C_BLUE })
  } else {
    lbl(ctx, '点「▶ 演示」：v_s 0 → 120 m/s 扫描两遍（先趋近 A，再远离 B）', lx + 12, ly + 74, { fs: 7.6, weight: 700, color: '#607D8B' })
  }
  /* 两行结果 */
  lbl(ctx, '● 趋近 A：f′前 = f₀·v/(v − v_s)', lx + 12, ly + 95, { fs: 8.2, weight: 700, color: C_RED })
  lbl(ctx, `${fApp.toFixed(1)} Hz`, lx + lw - 12, ly + 95, { fs: 12, weight: 800, color: C_RED, align: 'right', font: MONO })
  lbl(ctx, `λ′ = (v − v_s)/f₀ = ${((V_SOUND - vs) / F0).toFixed(3)} m`, lx + 22, ly + 109, { fs: 7.2, weight: 600, color: '#546E7A' })
  lbl(ctx, '● 远离 B：f′后 = f₀·v/(v + v_s)', lx + 12, ly + 127, { fs: 8.2, weight: 700, color: C_BLUE })
  lbl(ctx, `${fRec.toFixed(1)} Hz`, lx + lw - 12, ly + 127, { fs: 12, weight: 800, color: C_BLUE, align: 'right', font: MONO })
  lbl(ctx, `λ″ = (v + v_s)/f₀ = ${((V_SOUND + vs) / F0).toFixed(3)} m`, lx + 22, ly + 141, { fs: 7.2, weight: 600, color: '#546E7A' })

  /* 右：f′–v_s 曲线 */
  const cx0 = 48
  const cy0 = TOP + 24
  const cw = 244
  const ch = 152
  rr(ctx, cx0, cy0, cw, ch, 8)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, '接收频率 f′ 随 v_s 的变化（f₀ = 500 Hz）', cx0 + 8, cy0 + 12, { fs: 7.8, weight: 800, color: INK })
  const px0 = 68
  const px1 = 282
  const py0 = cy0 + 24
  const py1 = cy0 + 126
  const xOf = v => px0 + ((v - 0) / VS_MAX) * (px1 - px0)
  const yOf = f => py1 - ((f - F_MIN_PLOT) / (F_MAX_PLOT - F_MIN_PLOT)) * (py1 - py0)
  /* 网格 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.22)'
  ctx.lineWidth = 0.8
  for (const gfv of [400, 500, 600, 700, 800]) {
    const gy = yOf(gfv)
    ctx.beginPath()
    ctx.moveTo(px0, gy)
    ctx.lineTo(px1, gy)
    ctx.stroke()
    lbl(ctx, `${gfv}`, px0 - 3, gy, { fs: 6.2, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  }
  for (const gv of [0, 60, 120]) {
    const gx = xOf(gv)
    ctx.beginPath()
    ctx.moveTo(gx, py0 - 2)
    ctx.lineTo(gx, py1)
    ctx.stroke()
    lbl(ctx, `${gv}`, gx, py1 + 9, { fs: 6.6, weight: 700, color: '#78909C', align: gv === 120 ? 'right' : gv === 0 ? 'left' : 'center', font: MONO })
  }
  ctx.restore()
  lbl(ctx, 'v_s /(m/s)', px1, py1 + 18, { fs: 6.6, weight: 600, color: '#90A4AE', align: 'right' })
  /* f₀ = 500 Hz 参考虚线 */
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px0, yOf(F0))
  ctx.lineTo(px1, yOf(F0))
  ctx.stroke()
  ctx.restore()
  lbl(ctx, 'f₀', px1 - 2, yOf(F0) - 6, { fs: 6.6, weight: 800, color: '#78909C', align: 'right' })
  /* 两条曲线 */
  ctx.save()
  ctx.lineWidth = 2
  ctx.lineJoin = 'round'
  ctx.strokeStyle = C_RED
  strokeCurve(ctx, xOf(0), xOf(VS_MAX), 60, xv => {
    const vv = ((xv - px0) / (px1 - px0)) * VS_MAX
    return yOf((F0 * V_SOUND) / (V_SOUND - vv))
  })
  ctx.strokeStyle = C_BLUE
  strokeCurve(ctx, xOf(0), xOf(VS_MAX), 60, xv => {
    const vv = ((xv - px0) / (px1 - px0)) * VS_MAX
    return yOf((F0 * V_SOUND) / (V_SOUND + vv))
  })
  ctx.restore()
  lbl(ctx, '趋近 A', xOf(62), yOf((F0 * V_SOUND) / (V_SOUND - 62)) - 10, { fs: 7.0, weight: 800, color: C_RED, align: 'right' })
  lbl(ctx, '远离 B', xOf(VS_MAX) - 2, yOf(F_REC_MIN) - 8, { fs: 7.0, weight: 800, color: C_BLUE, align: 'right' })
  /* 动点 */
  const dot = (v, f, col) => {
    ctx.save()
    ctx.beginPath()
    ctx.arc(xOf(v), yOf(f), 4, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
  }
  dot(vs, fApp, C_RED)
  dot(vs, fRec, C_BLUE)

  threeCards(ctx, [
    { title: '趋近 A：f′ > f₀', color: C_RED, t1: 'f′=f₀v/(v−v_s)，v_s↑ → f′↑（最高 772.7 Hz）' },
    { title: '远离 B：f′ < f₀', color: C_BLUE, t1: 'f′=f₀v/(v+v_s)，v_s↑ → f′↓（最低 369.6 Hz）' },
    { title: '极限提醒', color: C_ORANGE, t1: 'v_s 越接近声速 v，f′前 越大；实际必须 v_s < v' },
  ])
  lbl(ctx, '趋近：f′前 = f₀·v/(v − v_s) 随 v_s 增大而增大；远离：f′后 = f₀·v/(v + v_s) 随 v_s 增大而减小（v = 340 m/s，f₀ = 500 Hz）', 0, 131, { fs: 7.3, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ④ 驶过瞬间：音调骤降（警笛）
 * ============================================================ */
function drawStep3(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '声源以 v_s = 60 m/s 向右驶过静止观察者：驶近听到 607 Hz，驶过瞬间突变为 425 Hz（音调骤降）', -289, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  const t = st.time
  const passed = st.passed
  if (st.running || st.done) {
    if (t >= 0.3 && !passed) lbl(ctx, '🔊 驶近：607 Hz（音调变高）', 290, TOP + 15, { fs: 8, weight: 800, color: C_RED, align: 'right' })
    else if (passed && t < 5.95) lbl(ctx, '🔊 驶过瞬间 → 425 Hz（音调变低）', 290, TOP + 15, { fs: 8, weight: 800, color: C_BLUE, align: 'right' })
    else if (st.done) lbl(ctx, '🔊 音效已结束', 290, TOP + 15, { fs: 8, weight: 800, color: '#90A4AE', align: 'right' })
  }

  /* 左：道路示意（380×152） */
  const bx = -290
  const by = TOP + 28
  const bw = 380
  const bh = 152
  rr(ctx, bx, by, bw, bh, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  const cy = by + bh / 2
  /* 路面 */
  rr(ctx, bx + 12, cy - 11, bw - 24, 22, 7)
  ctx.fillStyle = '#ECEFF1'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.save()
  ctx.setLineDash([7, 6])
  ctx.strokeStyle = 'rgba(144,164,174,0.75)'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(bx + 18, cy)
  ctx.lineTo(bx + bw - 18, cy)
  ctx.stroke()
  ctx.restore()

  /* 观察者 M 在示意图正中（x = −100，对应 x_s = 0） */
  const xObs = bx + bw / 2
  micIcon(ctx, xObs, cy, { ring: passed ? C_BLUE : C_RED, clock: t, letter: 'M' })
  chipTxt(ctx, '静止观察者 M', xObs, by + 15, { fs: 7.4, color: INK })
  chipTxt(ctx, passed ? '驶离：f′ = 425.0 Hz ↓' : '驶近：f′ = 607.1 Hz ↑', xObs, by + bh - 15, { fs: 8.0, color: passed ? C_BLUE : C_RED })

  /* 声源 S 沿道路从左端驶到右端：u = t / DUR[3]，u = 0.5 时正好经过 M */
  const ta = Math.min(t, DUR[3])
  const xL = bx + 20
  const xR = bx + bw - 20
  const xs = xL + (xR - xL) * (ta / DUR[3])
  /* 声波弧（朝向观察者一侧） */
  ctx.save()
  const dir = xs < xObs ? 1 : -1
  for (let i = 0; i < 2; i++) {
    const ph = (t * 1.5 + i * 0.5) % 1
    const rad = 12 + ph * 14
    ctx.beginPath()
    ctx.arc(xs, cy, rad, dir > 0 ? -0.55 : Math.PI - 0.55, dir > 0 ? 0.55 : Math.PI + 0.55)
    ctx.strokeStyle = passed ? C_BLUE : C_RED
    ctx.globalAlpha = (1 - ph) * 0.65
    ctx.lineWidth = 1.7
    ctx.stroke()
  }
  ctx.restore()
  /* 声源与速度箭头 */
  speakerDot(ctx, xs, cy, { label: 'S', r: 8.5 })
  ctx.save()
  ctx.strokeStyle = C_ORANGE
  ctx.fillStyle = C_ORANGE
  ctx.lineWidth = 1.8
  ctx.beginPath()
  ctx.moveTo(xs - 8, cy - 23)
  ctx.lineTo(xs + 18, cy - 23)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(xs + 25, cy - 23)
  ctx.lineTo(xs + 16, cy - 27)
  ctx.lineTo(xs + 16, cy - 19)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  chipTxt(ctx, '60 m/s →', xs, cy - 36, { fs: 6.8, color: C_ORANGE })

  /* 右：f′–x_s 阶梯曲线 */
  const cx0 = 100
  const cy0 = TOP + 24
  const cw = 192
  const ch = 152
  rr(ctx, cx0, cy0, cw, ch, 8)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.2
  ctx.stroke()
  lbl(ctx, 'f′ 随小车位置 x_s 的变化', cx0 + 8, cy0 + 12, { fs: 7.8, weight: 800, color: INK })
  const px0 = 124
  const px1 = 282
  const py0 = cy0 + 28
  const py1 = cy0 + 128
  const fLo = 380
  const fHi = 660
  const xOf = xm => px0 + ((xm + 1.2) / 2.4) * (px1 - px0)
  const yOf = f => py1 - ((f - fLo) / (fHi - fLo)) * (py1 - py0)
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.25)'
  ctx.lineWidth = 0.8
  for (const gfv of [400, 500, 600]) {
    ctx.beginPath()
    ctx.moveTo(px0, yOf(gfv))
    ctx.lineTo(px1, yOf(gfv))
    ctx.stroke()
    lbl(ctx, `${gfv}`, px0 - 3, yOf(gfv), { fs: 6.2, weight: 700, color: '#90A4AE', align: 'right', font: MONO })
  }
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = '#B0BEC5'
  ctx.beginPath()
  ctx.moveTo(px0, yOf(F0))
  ctx.lineTo(px1, yOf(F0))
  ctx.stroke()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = '#CFD8DC'
  ctx.beginPath()
  ctx.moveTo(xOf(0), py0)
  ctx.lineTo(xOf(0), py1)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '−1.2', px0, py1 + 9, { fs: 6.4, weight: 700, color: '#78909C', align: 'left', font: MONO })
  lbl(ctx, '0', xOf(0), py1 + 9, { fs: 6.6, weight: 800, color: '#455A64', align: 'center', font: MONO })
  lbl(ctx, '+1.2 m', px1, py1 + 9, { fs: 6.4, weight: 700, color: '#78909C', align: 'right', font: MONO })
  /* 阶梯：驶近 607.1 Hz（红）→ 驶过瞬间竖直下降 → 驶离 425.0 Hz（蓝） */
  const xZero = xOf(0)
  ctx.save()
  ctx.lineWidth = 2.4
  ctx.strokeStyle = C_RED
  ctx.beginPath()
  ctx.moveTo(px0, yOf(F_APP))
  ctx.lineTo(xZero, yOf(F_APP))
  ctx.stroke()
  ctx.strokeStyle = C_BLUE
  ctx.beginPath()
  ctx.moveTo(xZero, yOf(F_REC))
  ctx.lineTo(px1, yOf(F_REC))
  ctx.stroke()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(xZero, yOf(F_APP))
  ctx.lineTo(xZero, yOf(F_REC))
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '607 Hz', px0 + 2, yOf(F_APP) - 8, { fs: 7.0, weight: 800, color: C_RED })
  lbl(ctx, '425 Hz', px1 - 2, yOf(F_REC) + 9, { fs: 7.0, weight: 800, color: C_BLUE, align: 'right' })
  lbl(ctx, '驶过瞬间', xZero, py0 - 4, { fs: 6.6, weight: 800, color: '#546E7A', align: 'center' })
  /* 动点 */
  const curF = passed ? F_REC : F_APP
  ctx.save()
  ctx.beginPath()
  ctx.arc(xOf(Math.max(-1.2, Math.min(1.2, -1.2 + 2.4 * (ta / DUR[3])))), yOf(curF), 4, 0, Math.PI * 2)
  ctx.fillStyle = passed ? C_BLUE : C_RED
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()

  threeCards(ctx, [
    { title: '驶近（趋近）', color: C_RED, t1: 'f′ = f₀·v/(v − v_s) = 607.1 Hz（音调高）' },
    { title: '驶离（远离）', color: C_BLUE, t1: 'f′ = f₀·v/(v + v_s) = 425.0 Hz（音调低）' },
    { title: '生活现象', color: C_ORANGE, t1: '救护车 / 警车鸣笛驶过：音调“高 → 低”骤降' },
  ])
  lbl(ctx, '声源频率 f₀ = 500 Hz 始终不变；观察者听到的频率在驶过瞬间从 607.1 Hz 突降到 425.0 Hz（v = 340 m/s，v_s = 60 m/s）', 0, 131, { fs: 7.3, weight: 600, color: '#607D8B', align: 'center' })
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

  lbl(ctx, '多普勒效应 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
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

/* ============================================================
 * 主组件
 * ============================================================ */
export default function SoundDopplerScene() {
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, fired: {}, lastHold: 'off' })
  const canvasRef = useRef(null)
  const toneRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick(x => x + 1)

  function getTone() {
    if (!toneRef.current) toneRef.current = createDopplerTone()
    return toneRef.current
  }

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

      /* 同步音效：按接收频率 f′ 播放（真实 Hz） */
      const tone = toneRef.current
      if (tone) {
        if (s.run && !st.done) {
          for (const ev of st.events) {
            if (s.t >= ev.t && !s.fired[ev.id]) {
              s.fired[ev.id] = true
              if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
              else if (ev.kind === 'tone' || ev.kind === 'chime') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6 })
            }
          }
        }
        const hd = st.hold
        const hKey = hd && hd.on && hd.level > 0.005 ? `h|${Math.round(hd.f)}|${hd.level.toFixed(2)}` : 'off'
        if (hKey !== s.lastHold) {
          s.lastHold = hKey
          if (hKey === 'off') tone.stopHold()
          else tone.hold(hd.f, hd.level)
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.vs.toFixed(0)}|${st.passed ? 1 : 0}|${st.scanPhase}`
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
      S.current.lastHold = 'off'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    s.lastHold = 'off'
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    S.current.lastHold = 'off'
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
    '▶ 演示：声源静止 → 同心圆波前，500 Hz 不变',
    '▶ 演示：声源运动 → 前密后疏，前高后低',
    '▶ 演示：v_s 0 → 120 m/s，看 f′–v_s 曲线',
    '▶ 演示：60 m/s 驶过观察者，听音调骤降',
  ]
  const PRIMARY_RUN = [
    '正在演示：声源静止，同心圆波前向外扩散…',
    '正在演示：前方变密（607 Hz）、后方变疏（425 Hz）…',
    '正在演示：v_s 0 → 120 m/s 扫描 f′…',
    '正在演示：驶近 607 Hz → 驶过瞬间 → 425 Hz…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const vsNow = st.vs || 0
  const liveItems = step === 0
    ? [
      ['声源状态', '静止 v_s = 0', C_BLUE],
      ['波长 λ', 'v/f₀ = 0.68 m', C_TEAL],
      ['接收频率 f′', 'f₀ = 500 Hz（不变）', C_ORANGE],
    ]
    : step === 1
      ? [
        ['前方 A f′', `${F_APP.toFixed(1)} Hz ↑`, C_RED],
        ['后方 B f′', `${F_REC.toFixed(1)} Hz ↓`, C_BLUE],
        ['波长', `λ′ ${LAM_APP.toFixed(2)} · λ″ ${LAM_REC.toFixed(2)} m`, C_TEAL],
      ]
      : step === 2
        ? [
          ['声源速度 v_s', `${vsNow.toFixed(0)} m/s`, C_BLUE],
          ['趋近 f′前', `${((F0 * V_SOUND) / (V_SOUND - vsNow)).toFixed(1)} Hz`, C_RED],
          ['远离 f′后', `${((F0 * V_SOUND) / (V_SOUND + vsNow)).toFixed(1)} Hz`, C_BLUE],
        ]
        : [
          ['驶近 f′', '607.1 Hz ↑', C_RED],
          ['驶过瞬间', '→ 425.0 Hz ↓', C_BLUE],
          ['声源频率 f₀', '500 Hz（不变）', C_ORANGE],
        ]

  const footNote = 'v = 340 m/s（约 15 ℃ 空气）· f₀ = 500 Hz · 音效按接收频率 f′ 的真实频率播放'
  const title = '多普勒效应'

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
        <NbSoundDopplerLab key={labKey} />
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
                <div style={styles.panelTitle}>🔊 多普勒效应</div>
                <div style={styles.panelSub}>声源运动 · 波前压缩与拉伸 · 接收频率</div>
              </div>
              <span style={styles.badge}>高中挑战</span>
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