/**
 * UniformAccelScene.jsx — 研究匀变速直线运动（力学第 13 项 · 高中力学 · 必修一）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（对标抖音同知识点优秀视频：钩子问题 → 演示 → 读数 → 结论）
 *     ① 器材与操作：50 Hz 打点计时器 + 学生电源 + 带滑轮长木板 + 小车 + 纸带 + 2 只钩码；先接通电源再释放小车，
 *        纸带点迹由密变疏；每 5 点取 1 计数点 O A B C D E F（T = 0.1 s）
 *     ② 求瞬时速度：中间时刻速度 = 这段时间的平均速度；B→D 求 v_C = (s₂+s₃)/(2T) = 0.50 m/s；C→E 求 v_D = (s₄+s₅)/(2T) = 0.60 m/s
 *     ③ 逐差法求加速度：6 段位移 s₁…s₆ = 2.50/3.50/4.50/5.50/6.50/7.50 cm，Δs = 1.00 cm 恒定（= aT²）；
 *        a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)² = 1.00 m/s²；v-t 图像斜率 = a
 *     ④ 易错辨析：直流电？/ 先放带后通电？/ T = 0.02 s、分母 T²？
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbUniformAccelLab（NB 同款写实实验台：6 件装配 → 选钩码 → 通电 → 释放 → 取纸带 → 逐差法 → 记录 → 结论闸门）
 * 口径全部来自 uniformAccelModel.js；画法来自 uniformAccelRig.js（与 Tab2 共用同一套 NB 同款器材，设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbUniformAccelLab from './NbUniformAccelLab'
import {
  motionParams, tapeData, pointVelocity, accelByDiff, rawDots, vtPoints,
  pointName, fmtV, N_POINTS,
} from './uniformAccelModel'
import { drawUaRoom, drawUaApparatus, drawUaTapeView } from './uniformAccelRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480

/* Tab1 画布布局（设计坐标 720×480 原点居中）：
 *   顶栏 y −218..−158；底栏 y 198..232；右侧面板 x 26..336、y −158..188；
 *   左侧演示区 x −344..18、y −158..196：
 *     器材场景（rig 坐标 x −292..206、y −160..236）→ 缩放 0.70、平移 (−133, −8)；
 *     纸带特写（rig 坐标 x ±282、y −86..82）→ 缩放 0.64、平移 (−163, 18)。 */
const SCENE_K = 0.60
const SCENE_TX = -137
const SCENE_TY = -26
const TAPE_K = 0.58
const TAPE_TX = -165
const TAPE_TY = 16

const COL = {
  orange: '#E65100',
  orangeLt: '#FB8C00',
  blue: '#1565C0',
  teal: '#00897B',
  green: '#2E7D32',
  purple: '#6A1B9A',
  red: '#C62828',
}

const HOOKS_T1 = 2
const ST2 = tapeData(HOOKS_T1)
const SUB_DIGITS = ['₁', '₂', '₃', '₄', '₅', '₆']
const DUR = [7.0, 6.5, 7.5, 6.9]

/* ① 器材与操作 */
const S0_ON = 1.0
const S0_GO = 1.6
const S0_END = 6.0
const S0_TAU_END = 0.6 // 走完 30 cm 纸带对应 0.6 s（v0=0.2、a=1.0：0.2×0.6+0.5×1.0×0.36 = 0.30 m）

/* ② 求瞬时速度 */
const S1_P0 = 0.9 // 亮出 C 点与 B→D 整段
const S1_P1 = 2.4 // 量出 s₂、s₃
const S1_P2 = 3.6 // v_C 结果
const S1_P3 = 4.6 // 换 D 点（C→E）
const S1_P4 = 5.6 // v_D 结果

/* ③ 逐差法 */
const S2_G1 = 1.0 // 逐段量 s₁..s₆（每 0.2 s 一段）
const S2_P2 = 2.2 // Δs 校验
const S2_P3 = 3.4 // 前三段 / 后三段括线
const S2_P4 = 4.6 // 逐差法公式与结果
const S2_P5 = 6.0 // v-t 图

/* ④ 易错辨析 */
const S3_SD = 2.3
const S3 = [
  {
    tag: '误区 A', short: 'A', accent: '#C62828',
    q: '打点计时器接直流电也能打点？',
    ans: '✗ 必须接 50 Hz 交流电。',
    body: '电磁打点计时器靠 50 Hz 交变电流使振片振动，每 0.02 s 打一个点；接直流电振片不振动，打不出点。',
    calc: 'f = 50 Hz → 打点周期 T₀ = 1/f = 0.02 s\n每 5 点取 1 计数点：T = 5T₀ = 0.10 s\nO→F 共 6 个间隔 = 0.6 s，纸带长 30 cm',
    tip: '记住：50 Hz 交流电 → 每 0.02 s 打一点',
    negBadge: '🤔 误区 A：打点计时器能用直流电吗？',
    posBadge: '✗ 必须 50 Hz 交流电：直流电不打点',
    plate: ['50 Hz 交流电 → 每 0.02 s 一个点', '每 5 个点取 1 个计数点 → T = 0.1 s'],
  },
  {
    tag: '误区 B', short: 'B', accent: '#E65100',
    q: '先释放纸带，再接通电源也行？',
    ans: '✗ 必须先接通电源，后释放纸带。',
    body: '先放纸带：开头一段没有打点，等于丢掉了 s₁，纸带可能报废；实验结束要先断电再取纸带。',
    calc: '正确顺序：接 50 Hz 交流电 → 释放小车 → 打满断电\n本实验：O→F 6 个间隔、s₁ = 2.50 cm 起都有点\n模型 a = 1.00 m/s²：x = 0.2t + 0.5t²',
    tip: '记住：先通电、后放带；结束先断电',
    negBadge: '🤔 误区 B：先释放纸带，再接通电源？',
    posBadge: '✗ 必须先接通电源，再释放纸带（否则缺点）',
    plate: ['正确顺序：接通电源 → 释放纸带 → 断电', '先放带：开头缺一段点，s₁ 读不到'],
  },
  {
    tag: '误区 C', short: 'C', accent: '#6A1B9A',
    q: '相邻计数点的时间间隔是 0.02 s？逐差法分母是 T²？',
    ans: '✗ T = 0.1 s，分母是 (3T)²；cm 要先化成 m。',
    body: '0.02 s 是相邻两个“点”的时间间隔；每 5 个点取 1 个计数点后，相邻计数点的间隔 T = 5×0.02 s = 0.1 s。6 段分两组逐差，分母是 (3T)² = 0.09 s²。',
    calc: '每组 3 段：总时间 3T = 0.3 s → (3T)² = 0.09 s²\na = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²\n= (19.50−10.50)×10⁻² m ÷ 0.09 s² = 1.00 m/s²',
    tip: '记住：T = 0.1 s（不是 0.02 s）；分母 (3T)²',
    negBadge: '🤔 误区 C：计数点间隔 T = 0.02 s？分母 T²？',
    posBadge: '✗ 每 5 点取 1 点：T = 0.1 s，分母 (3T)²，cm→m',
    plate: ['T = 5 × 0.02 s = 0.1 s，分母 (3T)² = 0.09 s²', '9.00 cm = 0.09 m → a = 0.09 m ÷ 0.09 s² = 1.00 m/s²'],
  },
]

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function ding(vol = 1) {
  try {
    ensureAudio()
    if (!audioCtx) return
    const mk = (freq, t0, dur) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = freq
      g.gain.setValueAtTime(0.07 * vol, audioCtx.currentTime + t0)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + t0 + dur)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**，简练、关键数字醒目） ---------------- */
const LESSON = {
  purpose: '用打点计时器打出纸带，由点迹求**瞬时速度**，用**逐差法**算加速度，判断小车是否做**匀变速直线运动**。',
  principle: '**瞬时速度**：匀变速直线运动中，某段时间**中间时刻**的瞬时速度 = 这段时间的平均速度 → **v_C = (s₂+s₃)/(2T)**、**v_D = (s₄+s₅)/(2T)**。\n**加速度**：相邻相等时间 T 内的位移差恒定，**Δs = aT²** → 逐差法 **a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²**。\n**计数点**：打点计时器接 50 Hz 交流电，打点周期 0.02 s；每 **5 个点取 1 个计数点** → **T = 0.1 s**。',
  apparatus: '**带滑轮长木板**、**学生电源**（50 Hz 交流输出）、**打点计时器**（电磁式）、**纸带**、**小车**、**细绳**、**钩码**（50 g/只 ≈ 0.5 N）、**刻度尺**。',
}

const STEPS = [
  { short: '① 器材操作', name: '器材与操作' },
  { short: '② 求瞬时速度', name: '求瞬时速度' },
  { short: '③ 逐差法', name: '逐差法求加速度' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 器材与操作：纸带上的点为什么越来越稀？',
  '② 求瞬时速度：怎样求纸带上某点的瞬时速度？',
  '③ 逐差法求加速度：6 段位移藏着什么规律？',
  '④ 易错辨析：电源、放带顺序、计数点周期',
]
const RIGHT_TIP = ['高一 · 必修一 · 匀变速直线运动', 'v = 中间时刻平均速度 · Δs = aT²', 'T = 0.1 s · s = 2.5…7.5 cm', '3 个常见错误说法']

const STEP_GUIDE = [
  [
    '器材：**带滑轮长木板**、**学生电源**（50 Hz 交流输出）、**打点计时器**、**纸带**、**小车**、**钩码**（每只 50 g ≈ 0.5 N）。',
    '纸带一端固定在**小车后面**，另一端穿过打点计时器的**限位孔**；细绳跨过滑轮，挂 2 只钩码（F = 1.0 N）。',
    '**先接通电源**，再**释放小车**；纸带打满后立即断电、取下纸带，每 5 个点取 1 个计数点。',
  ],
  [
    '在纸带上标计数点 **O A B C D E F**：每 5 个点取 1 个，相邻计数点间隔 **T = 5×0.02 s = 0.1 s**。',
    '匀变速直线运动中，**中间时刻的瞬时速度 = 这段时间内的平均速度**。',
    '求 C 点取 **B→D**：**v_C = (s₂+s₃)/(2T)** = 40.0 cm/s = **0.50 m/s**；求 D 点取 **C→E**：**v_D = (s₄+s₅)/(2T)** = **0.60 m/s**。',
  ],
  [
    '量出 6 段位移（cm 化成 m）：s₁…s₆ = 2.50、3.50、4.50、5.50、6.50、7.50 cm；相邻差 **Δs = 1.00 cm 恒定** → 匀加速。',
    '6 段分两组逐差，数据全部用上：**a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)] / (3T)²**。',
    '代入：a = (19.50−10.50)×10⁻² m ÷ (0.30 s)² = **1.00 m/s²**；也可作 v-t 图，**斜率 = a**。',
  ],
  [
    '误区 A：打点计时器必须接 **50 Hz 交流电**，接直流电不振动、打不出点。',
    '误区 B：必须**先接通电源、后释放纸带**，否则开头缺一段点。',
    '误区 C：每 5 点取 1 计数点后 **T = 0.1 s**（不是 0.02 s）；逐差法分母是 **(3T)²**；cm 化成 m 要 ÷100。',
  ],
]

const STEP_NOTES = [
  [
    '打点计时器**先通电、后放带**；结束**先断电**再取下纸带。',
    '小车先停在**靠近打点计时器**处，纸带拉直、细绳绷直。',
    '释放时不要用手推小车（避免初速度忽大忽小）。',
  ],
  [
    '“中间时刻速度 = 平均速度”**只对匀变速直线运动成立**。',
    '两端点 O、F 不能直接求瞬时速度：前后没有对称的两段。',
    'cm ÷ 100 化成 m 再算；结果保留两位有效数字（0.50 m/s、0.60 m/s）。',
  ],
  [
    '6 段逐差法分母是 **(3T)² = 0.09 s²**，不是 T²、也不是 (6T)²。',
    'Δs = aT² 恒定可判断“是否匀变速”；求 a 用逐差法（6 段全用）误差更小。',
    '刻度尺读数保留两位小数（cm）；代入公式前先化成 m。',
  ],
  [
    '50 Hz 交流电 → 0.02 s/点；直流电打不出点。',
    '先放纸带后通电：开头缺一段点，s₁ 读不到，数据不能用。',
    '单位：cm → m 除以 100；时间：T = 0.1 s 不是 0.02 s。',
  ],
]

const CONCLUSION = [
  '打点计时器接 **50 Hz 交流电**，每 0.02 s 打一点；**先通电、后放带**。\n点迹**由密变疏**：相等时间内位移越来越大 → 小车做**加速直线运动**。',
  '匀变速直线运动中，**中间时刻的瞬时速度 = 这段时间的平均速度**。\n本组（2 只钩码）：**v_C = 0.50 m/s**（B→D 中间时刻）、**v_D = 0.60 m/s**（C→E 中间时刻）。',
  '同一纸带相邻位移差 **Δs = 1.00 cm 恒定**（Δs = aT²）→ 匀加速直线运动。\n逐差法 **a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)² = 1.00 m/s²**；v-t 图像**斜率 = a**。',
  '打点计时器用 **50 Hz 交流电**；顺序 **先通电、后放带**。\n每 5 点取 1 计数点 → **T = 0.1 s**；逐差法分母 **(3T)²**；cm 化成 m 再代入。',
]

const HANDS_ON = {
  goal: '在 NB 同款写实实验台上自己动手：六件器材按顺序装配（带滑轮长木板 → 学生电源 → 打点计时器 → 纸带 → 小车 → 钩码）后，可选钩码 1 / 2 / 3 只（F = 0.5 / 1.0 / 1.5 N）；先点「🔌 接通电源」再点「▶ 释放小车」（顺序反了会有提示），小车拖纸带匀加速前进、50 Hz 打点（由密变疏），到终点自动停表；点「✂ 取下纸带」进入纸带特写：计数点 O..F、读数 d₁..d₆、前三段/后三段括线与逐差法三行公式；点「✓ 记录这组数据」，换钩码再测，≥2 组且钩码数不同后点「✓ 得出结论」',
  apparatus: [
    '橙色实验桌（NB 同款深灰底、橙桌橙木板）+ 带滑轮长木板：板长 100 cm（300 px，PPC = 3 px/cm）',
    '学生电源：银灰机壳 + 黑色面板 + 红/黑接线柱 + 红黑导线接打点计时器顶部；接通后绿色指示灯发亮',
    '打点计时器（电磁式）：银灰机身、红黑接线柱、限位孔（纸带穿过），50 Hz 振动打点',
    '红色小车：车身 10 cm × 5 cm（30 × 15 px）、两只车轮；纸带右端固定在小车后面',
    '白色纸带：宽 6 px（按比例应约 0.5 px，有意加宽便于观察，已知偏差）；50 Hz 原始点 + 每 5 点 1 个计数点 O A B C D E F',
    '定滑轮（Ø 6 cm）+ 细绳 + 钩码 1–3 只（银色圆柱 Ø 4 cm × 3 cm），悬在桌沿外',
    '纸带特写：纸带总长按 6 段位移跨度自适应（2 只钩码 30 cm → 18.8 px/cm）+ 0–30 cm 刻度尺',
  ],
  steps: [
    '按顺序装配 6 件器材（点器材卡或「▶ 装 下一件」；装错顺序会有提示，虚线框高亮下一件）',
    '选钩码：「1 只 / 2 只 / 3 只」（F = 0.5 / 1.0 / 1.5 N）',
    '点「🔌 接通电源」→ 电源指示灯亮、打点计时器开始打点；再点「▶ 释放小车」',
    '看小车被钩码拉动、拖着纸带加速前进，纸带上点迹由密变疏；到终点自动停表',
    '点「✂ 取下纸带」：看计数点 O..F、读数与逐差法三行公式 → 点「✓ 记录这组数据」→「↻ 换钩码再测一条纸带」→ ≥2 组且钩码数不同后点「✓ 得出结论」',
  ],
  note: '口径（uniformAccelModel.js 唯一来源）：打点计时器 50 Hz 交流电 → 打点周期 0.02 s；每 5 个点取 1 个计数点 → T = 0.1 s；纸带 7 个计数点 O A B C D E F、6 段位移 s₁…s₆。小车总质量 M = 1.0 kg，每只钩码 50 g（g = 10 N/kg → 0.5 N/只），忽略摩擦、滑轮与纸带阻力：F = 0.5n N、a = F/M = 0.50 / 1.00 / 1.50 m/s²（n = 1/2/3）；释放初速度 v₀ = 0.20 m/s，O 点为计时起点：d_k = v₀(kT) + ½a(kT)²。2 只钩码：s = 2.50/3.50/4.50/5.50/6.50/7.50 cm（总长 30 cm），Δs = aT² = 1.00 cm，v_C = (s₂+s₃)/(2T) = 0.50 m/s，v_D = (s₄+s₅)/(2T) = 0.60 m/s，逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)² = 1.00 m/s²。器材外形先对照 NB「Measure velocity with a ticker-tape timer」模板页（深灰底、橙桌橙木板、红小车、银灰计时器、上方学生电源、白纸带、木板右端滑轮挂钩码）折算，PPC = 3 px/cm，与 Tab1 同一套画法。',
}

/* ---------------- 辅助 ---------------- */
function fillBg(ctx, color = '#EEF3F8') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

function wrapLines(ctx, text, maxW, fs = 10.6, weight = 700, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const out = []
  for (const para of String(text).split('\n')) {
    let cur = ''
    for (const ch of para) {
      if (cur && ctx.measureText(cur + ch).width > maxW) {
        out.push(cur)
        cur = ch
      } else {
        cur += ch
      }
    }
    out.push(cur)
  }
  ctx.restore()
  return out
}

function fitTxt(ctx, text, maxW, fs, weight = 800, font = FONT) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  return w <= maxW ? fs : Math.max(7.2, fs * maxW / w)
}

/* 画缩放后的器材场景（左侧演示区） */
function drawApparatus(ctx, o) {
  ctx.save()
  ctx.translate(SCENE_TX, SCENE_TY)
  ctx.scale(SCENE_K, SCENE_K)
  drawUaRoom(ctx)
  drawUaApparatus(ctx, o)
  ctx.restore()
}

/* 画缩放后的纸带特写（左侧演示区；深色底 + 纸带 + 计数点 + 读数 + 括线） */
function drawTape(ctx, o) {
  ctx.save()
  ctx.translate(TAPE_TX, TAPE_TY)
  ctx.scale(TAPE_K, TAPE_K)
  ctx.fillStyle = '#2C3238'
  rr(ctx, -320, -150, 640, 300, 16)
  ctx.fill()
  const brs = []
  if (o.bracket) brs.push(o.bracket)
  if (Array.isArray(o.brackets)) brs.push(...o.brackets)
  drawUaTapeView(ctx, {
    hooks: HOOKS_T1, y: 0, letters: true, showD: true, ruler: false,
    segHL: o.segHL, dotHL: o.dotHL,
    brackets: brs.map((b) => ({ ...b, yy: -62 })),
  })
  ctx.restore()
}

/* 左侧演示区顶部徽标（自动缩字，宽 ≤ 352） */
function leftBadge(ctx, text, tone = 'info') {
  const map = {
    good: { bg: 'rgba(232,245,233,0.98)', stroke: '#66BB6A', color: '#1B5E20' },
    calc: { bg: 'rgba(227,242,253,0.98)', stroke: '#64B5F6', color: '#0D47A1' },
    warn: { bg: 'rgba(255,243,224,0.98)', stroke: '#FFB74D', color: '#BF360C' },
    bad: { bg: 'rgba(255,235,238,0.98)', stroke: '#EF9A9A', color: '#B71C1C' },
    info: { bg: 'rgba(255,248,225,0.98)', stroke: '#FFD54F', color: '#6A4A12' },
  }
  const t = map[tone] || map.info
  const fs = fitTxt(ctx, text, 328, 10.4, 800)
  tagC(ctx, -163, -138, text, { bg: t.bg, stroke: t.stroke, color: t.color, fs, h: 22, weight: 800, padX: 10 })
}

/* 左侧演示区底部公式板（x −342..18，y 118..182），让出上方器材桌腿 */
function plate(ctx, lines, tone = 'info') {
  if (!lines || !lines.length) return
  const map = {
    info: { fill: 'rgba(255,255,255,0.95)', stroke: '#DDE5ED', color: '#455A64' },
    calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#64B5F6', color: '#0D47A1' },
    good: { fill: 'rgba(232,245,233,0.97)', stroke: '#66BB6A', color: '#1B5E20' },
    warn: { fill: 'rgba(255,243,224,0.97)', stroke: '#FFB74D', color: '#BF360C' },
  }
  const t = map[tone] || map.info
  const PY0 = 118
  const PH0 = 64
  card(ctx, -342, PY0, 360, PH0, { r: 10, fill: t.fill, stroke: t.stroke, lw: 1.4 })
  const n = Math.min(3, lines.length)
  const lh = n === 1 ? 0 : n === 2 ? 22 : 17
  const y0 = PY0 + PH0 / 2 - ((n - 1) * lh) / 2
  lines.slice(0, 3).forEach((ln, i) => {
    const isMono = !/[\u4e00-\u9fa5]/.test(ln)
    const base = i === 0 ? 12.6 : 10.8
    const font = isMono ? MONO : FONT
    const fs = fitTxt(ctx, ln, 334, base, 800, font)
    txt(ctx, ln, -162, y0 + i * lh, { color: t.color, fs, weight: 800, align: 'center', font })
  })
}

/* ---------------- 面板基础 ---------------- */
const PANEL = { PX: 26, PY: -158, PW: 310, PH: 346 }
function panelCard(ctx) {
  const { PX, PY, PW, PH } = PANEL
  card(ctx, PX, PY, PW, PH, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  return PANEL
}
function box(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E3EAF2', lw = 1.2, r = 9 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}
function panelHead(ctx, title, sub) {
  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, title, PX + 14, PY + 21, { color: '#263238', fs: 11.8, weight: 900 })
  if (sub) txt(ctx, sub, PX + 14, PY + 38, { color: '#78909C', fs: 9.2, weight: 700 })
  return { x: PX + 14, w: PW - 28, y0: PY + 52 }
}

/* 行卡片：主文 + 说明（无大数值） */
function rowBox(ctx, x, y, w, h, lit, accent, main, sub) {
  box(ctx, x, y, w, h, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.5 : 1.1, r: 8 })
  if (lit) { rr(ctx, x, y + 5, 3.6, h - 10, 1.8); ctx.fillStyle = accent; ctx.fill() }
  txt(ctx, main, x + 11, y + 15, { color: lit ? '#263238' : '#90A4AE', fs: 10.6, weight: 800 })
  if (sub) txt(ctx, sub, x + 11, y + h - 10, { color: lit ? '#607D8B' : '#B0BEC5', fs: 8.8, weight: 700 })
}

/* 行卡片：公式 + 代入 + 右下大数值 */
function rowBig(ctx, x, y, w, h, lit, accent, main, sub, val) {
  box(ctx, x, y, w, h, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.6 : 1.1, r: 9 })
  if (lit) { rr(ctx, x, y + 6, 4, h - 12, 2); ctx.fillStyle = accent; ctx.fill() }
  txt(ctx, main, x + 12, y + 16, { color: lit ? '#263238' : '#90A4AE', fs: 11.2, weight: 900, font: MONO })
  txt(ctx, sub, x + 12, y + 34, { color: lit ? '#546E7A' : '#B0BEC5', fs: 8.8, weight: 700, font: MONO })
  const has = val && val !== '—'
  txt(ctx, val || '—', x + w - 11, y + h - 14, { color: lit && has ? accent : '#B0BEC5', fs: has ? 16.5 : 13, weight: 900, align: 'right', font: MONO })
}

/* ================================================================== */
/* ① 器材与操作                                                        */
/* ================================================================== */
function step0View(t) {
  const st = ST2
  const powered = t >= S0_ON
  const moving = t >= S0_GO && t < S0_END
  let tau = 0
  if (t >= S0_GO) tau = Math.min(S0_TAU_END, ((t - S0_GO) / (S0_END - S0_GO)) * S0_TAU_END)
  const x = st.v0 * tau + 0.5 * st.a * tau * tau
  return { powered, moving, tau, x, ended: t >= S0_END }
}

function drawMiniTape(ctx, x, y, w, tau, showLetters) {
  const st = ST2
  const sc = w / 0.30
  const ty = y + 32
  ctx.fillStyle = '#FBF8F0'
  rr(ctx, x, ty - 12, w, 24, 3); ctx.fill()
  ctx.strokeStyle = '#CFC7B5'; ctx.lineWidth = 1
  rr(ctx, x, ty - 12, w, 24, 3); ctx.stroke()
  const dots = rawDots(HOOKS_T1, tau)
  dots.forEach((d) => {
    const px = x + d.x * sc
    if (px > x + w - 2) return
    ctx.beginPath()
    ctx.arc(px, ty, d.counting ? 3 : 1.45, 0, Math.PI * 2)
    ctx.fillStyle = d.counting ? '#1B2025' : '#4A5560'
    ctx.fill()
  })
  if (showLetters) {
    for (let k = 0; k < N_POINTS; k += 1) {
      txt(ctx, pointName(k), x + st.d[k] * sc, ty - 21, { color: '#1565C0', fs: 10.2, weight: 900, align: 'center' })
    }
  }
  const cap = showLetters ? '每 5 点取 1 计数点：T = 0.1 s' : (tau > 0 ? '纸带上的点：50 Hz，每 0.02 s 打一点' : '白色纸带（等待打点）')
  txt(ctx, cap, x + w / 2, y + 74, { color: '#607D8B', fs: 9.2, weight: 800, align: 'center' })
}

function drawStep0(ctx, t, clock) {
  const v = step0View(t)
  drawApparatus(ctx, { hooks: HOOKS_T1, x: v.x, tSim: v.tau, powered: v.powered, moving: v.moving, clock, letters: false })

  if (t < S0_ON) leftBadge(ctx, '🤔 纸带上的点为什么越来越稀？', 'info')
  else if (t < S0_GO) leftBadge(ctx, '① 接通 50 Hz 交流电：每 0.02 s 打一点', 'calc')
  else if (v.moving) leftBadge(ctx, '② 释放小车：拖着纸带加速，点迹由密变疏', 'calc')
  else leftBadge(ctx, '✓ 点迹由密变疏 → 小车做加速直线运动', 'good')

  const { x, w, y0 } = panelHead(ctx, '① 器材与操作', '打点计时器 50 Hz · 每 5 点取 1 计数点')
  const rows = [
    [t >= S0_ON, COL.blue, '打点计时器接 50 Hz 交流电', 'f = 50 Hz → 打点周期 T₀ = 0.02 s'],
    [t >= S0_GO, COL.teal, '先接通电源，后释放纸带', '顺序反了：开头缺一段点，甚至打不出点'],
    [t >= 3.4, COL.orange, '点迹由密变疏', '相等时间内位移越来越大 → 加速运动'],
    [t >= S0_END, COL.green, '每 5 个点取 1 个计数点', 'O A B C D E F：T = 5×0.02 s = 0.1 s'],
  ]
  const rh = 42, gap = 7
  rows.forEach(([lit, accent, main, sub], i) => rowBox(ctx, x, y0 + i * (rh + gap), w, rh, lit, accent, main, sub))
  const my = y0 + 4 * (rh + gap) + 4
  drawMiniTape(ctx, x, my, w, v.tau, v.ended)

  let pl, tone
  if (t < S0_ON) { pl = ['打点计时器：50 Hz 交流电', '每 0.02 s 打一个点']; tone = 'info' }
  else if (t < S0_GO) { pl = ['接通电源：计时器开始打点', '小车还没动 → 先别放纸带']; tone = 'calc' }
  else if (v.moving) { pl = [`释放小车：t = ${v.tau.toFixed(2)} s · x = ${(v.x * 100).toFixed(1)} cm`, '点迹由密变疏 → 小车加速']; tone = 'calc' }
  else { pl = ['✓ 纸带打好：O→F 共 6 个间隔', '每 5 点取 1 点 → T = 0.1 s']; tone = 'good' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ② 求瞬时速度                                                        */
/* ================================================================== */
function step1View(t) {
  const vC = pointVelocity({ hooks: HOOKS_T1, k: 3 })
  const vD = pointVelocity({ hooks: HOOKS_T1, k: 4 })
  return {
    vC, vD,
    mode: t < S1_P3 ? 'C' : 'D',
    showC: t >= S1_P0 && t < S1_P3,
    cNum: t >= S1_P1, cRes: t >= S1_P2,
    showD: t >= S1_P3, dNum: t >= S1_P4, dRes: t >= S1_P4,
  }
}

function drawStep1(ctx, t) {
  const v = step1View(t)
  let dotHL = null, brackets = [], segHL = null
  if (v.showC) {
    dotHL = 3
    brackets = [{ k1: 2, k2: 4, label: 'B→D：2T = 0.2 s', color: '#1E88E5' }]
    if (v.cNum) segHL = [1, 2]
  } else if (v.showD) {
    dotHL = 4
    brackets = [{ k1: 3, k2: 5, label: 'C→E：2T = 0.2 s', color: '#00897B' }]
    if (v.dNum) segHL = [3, 4]
  }
  drawTape(ctx, { segHL, dotHL, brackets })

  if (t < S1_P0) leftBadge(ctx, '🤔 怎样求纸带上 C 点的瞬时速度？', 'info')
  else if (t < S1_P1) leftBadge(ctx, '取 B→D 整段：C 是这段时间的中间时刻', 'calc')
  else if (t < S1_P2) leftBadge(ctx, '量 s₂、s₃：v_C = (s₂+s₃)/(2T)', 'calc')
  else if (t < S1_P3) leftBadge(ctx, '✓ v_C = 0.50 m/s · 换 D 点：C→E', 'good')
  else if (t < S1_P4) leftBadge(ctx, '量 s₄、s₅：v_D = (s₄+s₅)/(2T)', 'calc')
  else leftBadge(ctx, '✓ 中间时刻速度 = 这段时间的平均速度', 'good')

  const { x, w, y0 } = panelHead(ctx, '② 求瞬时速度', '中间时刻速度 = 这段时间内的平均速度')
  box(ctx, x, y0, w, 50, { fill: '#F3E5F5', stroke: '#BA68C8', lw: 1.2, r: 9 })
  txt(ctx, '原理：某段时间中间时刻的瞬时速度 = 这段时间的平均速度', x + 10, y0 + 16, { color: '#4A148C', fs: 8.9, weight: 800 })
  txt(ctx, '即 v_(t/2) = x / t（只对匀变速直线运动成立）', x + 10, y0 + 35, { color: '#6A1B9A', fs: 9.2, weight: 800 })

  const rh = 64
  const r1y = y0 + 50 + 10
  rowBig(ctx, x, r1y, w, rh, t >= S1_P0, COL.blue, 'v_C = (s₂+s₃) / (2T)',
    v.cNum ? '= (3.50 + 4.50) cm ÷ 0.2 s = 40.0 cm/s' : 'C 是 B→D 的中间时刻（t = 0.3 s）',
    v.cRes ? fmtV(v.vC) : '—')
  const r2y = r1y + rh + 8
  rowBig(ctx, x, r2y, w, rh, t >= S1_P3, COL.teal, 'v_D = (s₄+s₅) / (2T)',
    v.dNum ? '= (5.50 + 6.50) cm ÷ 0.2 s = 60.0 cm/s' : 'D 是 C→E 的中间时刻（t = 0.4 s）',
    v.dRes ? fmtV(v.vD) : '—')

  if (t >= S1_P2) {
    const ny = r2y + rh + 10
    box(ctx, x, ny, w, 60, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.2, r: 8 })
    txt(ctx, '也可以整段量（不必分段）：', x + 9, ny + 14, { color: '#546E7A', fs: 8.8, weight: 800 })
    txt(ctx, 'v_C = (d₄ − d₂)/(2T) = (16.00−6.00)cm ÷ 0.2 s', x + 9, ny + 31, { color: '#37474F', fs: 8.8, weight: 800, font: MONO })
    txt(ctx, '= 0.50 m/s；同法 v_D = (d₅−d₃)/(2T) = 0.60 m/s', x + 9, ny + 47, { color: '#1565C0', fs: 8.6, weight: 800, font: MONO })
  }

  let pl, tone
  if (t < S1_P0) { pl = ['v = 这段位移 ÷ 这段时间', '关键：这段时间的中间时刻正好是目标点']; tone = 'info' }
  else if (t < S1_P2) { pl = ['B→D 的中间时刻是 C：用 (s₂+s₃)/(2T)', '= (3.50+4.50) cm ÷ 0.2 s = 40.0 cm/s']; tone = 'info' }
  else if (t < S1_P3) { pl = ['v_C = (s₂+s₃)/(2T) = 0.50 m/s', '（= 40.0 cm/s；cm 化 m 再算）']; tone = 'calc' }
  else if (t < S1_P4) { pl = ['C→E 的中间时刻是 D：用 (s₄+s₅)/(2T)', '= (5.50+6.50) cm ÷ 0.2 s = 60.0 cm/s']; tone = 'info' }
  else { pl = ['v_C = 0.50 m/s · v_D = 0.60 m/s', '相邻 0.1 s 速度增 0.10 m/s → 匀加速']; tone = 'calc' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ③ 逐差法求加速度                                                    */
/* ================================================================== */
function step2View(t) {
  const sweep = t >= S2_G1 && t < S2_P2 ? Math.min(5, Math.floor((t - S2_G1) / 0.2)) : -1
  return {
    sweep,
    litCells: (i) => t >= S2_G1 + i * 0.2,
    ds: t >= S2_P2,
    brackets: t >= S2_P3,
    formula: t >= S2_P4,
    chart: t >= S2_P5,
  }
}

function drawVtChart(ctx, x, y, w, h, hooks) {
  box(ctx, x, y, w, h, { fill: '#FFFFFF', stroke: '#CFD8DC', lw: 1.2, r: 8 })
  const pts = vtPoints(hooks)
  const ox = x + 34
  const oy = y + h - 24
  const cw = w - 54
  const ch = h - 46
  const tMax = 0.5, vMin = 0.15, vMax = 0.75
  const px = (t) => ox + (t / tMax) * cw
  const py = (v) => oy - ((v - vMin) / (vMax - vMin)) * ch
  ctx.save()
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(ox, oy); ctx.lineTo(ox + cw + 4, oy)
  ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - ch - 2)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 't/s', ox + cw + 4, oy + 10, { color: '#607D8B', fs: 8.2, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'v/(m·s⁻¹)', ox + 2, oy - ch - 8, { color: '#607D8B', fs: 8.2, weight: 700 })
  for (let i = 1; i <= 4; i += 1) {
    const tt = i * 0.1
    txt(ctx, tt.toFixed(1), px(tt), oy + 9, { color: '#78909C', fs: 7.6, align: 'center', font: MONO, weight: 700 })
  }
  const vTicks = [0.3, 0.5, 0.7]
  vTicks.forEach((vv) => txt(ctx, vv.toFixed(1), ox - 5, py(vv), { color: '#78909C', fs: 7.6, align: 'right', font: MONO, weight: 700 }))
  ctx.save()
  ctx.strokeStyle = '#E65100'
  ctx.lineWidth = 1.8
  ctx.beginPath()
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p.t), py(p.v)); else ctx.lineTo(px(p.t), py(p.v)) })
  ctx.stroke()
  ctx.restore()
  pts.forEach((p) => {
    ctx.beginPath()
    ctx.arc(px(p.t), py(p.v), p.measured ? 3 : 2.6, 0, Math.PI * 2)
    ctx.fillStyle = p.measured ? '#1565C0' : '#90A4AE'
    ctx.fill()
    txt(ctx, pointName(p.k), px(p.t), py(p.v) - 9, { color: '#1565C0', fs: 7.4, weight: 800, align: 'center' })
  })
  const a = motionParams(hooks).a
  txt(ctx, `斜率 Δv/Δt = a = ${a.toFixed(2)} m/s²`, x + w - 8, oy - 10, { color: '#E65100', fs: 8.2, weight: 800, align: 'right', font: MONO })
}

function drawStep2(ctx, t) {
  const v = step2View(t)
  const segHL = v.sweep >= 0 ? [v.sweep] : null
  const brackets = v.brackets
    ? [
      { k1: 0, k2: 3, label: '前三段 s₁+s₂+s₃', color: '#1E88E5' },
      { k1: 3, k2: 6, label: '后三段 s₄+s₅+s₆', color: '#EF6C00' },
    ]
    : []
  drawTape(ctx, { segHL, brackets })

  if (t < S2_G1) leftBadge(ctx, '🤔 6 段位移 s₁…s₆ 之间藏着什么规律？', 'info')
  else if (t < S2_P2) leftBadge(ctx, `逐段量：s${SUB_DIGITS[Math.max(0, v.sweep)]} = ${(ST2.s[Math.max(0, v.sweep)] * 100).toFixed(2)} cm`, 'calc')
  else if (t < S2_P3) leftBadge(ctx, 'Δs = s₂−s₁ = 1.00 cm 处处相等 → 匀加速', 'good')
  else if (t < S2_P4) leftBadge(ctx, '前 3 段一组、后 3 段一组：逐差相减', 'calc')
  else if (t < S2_P5) leftBadge(ctx, 'a = 9.00 cm ÷ (0.30 s)² = 1.00 m/s²', 'good')
  else leftBadge(ctx, '✓ v-t 图像是倾斜直线，斜率 = 加速度 a', 'good')

  const { x, w, y0 } = panelHead(ctx, '③ 逐差法求加速度 a', '相邻相等时间 T 内位移差恒定：Δs = aT²')
  const cw = (w - 6) / 2
  const chh = 24, cgap = 4
  for (let i = 0; i < 6; i += 1) {
    const col = i < 3 ? 0 : 1
    const row = i % 3
    const cx = x + col * (cw + 6)
    const cy = y0 + row * (chh + cgap)
    const lit = v.litCells(i)
    const accent = col === 0 ? COL.blue : COL.orange
    box(ctx, cx, cy, cw, chh, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 6 })
    txt(ctx, `s${SUB_DIGITS[i]}`, cx + 8, cy + chh / 2 + 0.5, { color: lit ? accent : '#B0BEC5', fs: 10.2, weight: 900, font: MONO })
    txt(ctx, lit ? `${(ST2.s[i] * 100).toFixed(2)} cm` : '— cm', cx + cw - 8, cy + chh / 2 + 0.5, { color: lit ? '#263238' : '#B0BEC5', fs: 11.2, weight: 900, align: 'right', font: MONO })
  }
  const dsTxt = 'Δs = s₂−s₁ = … = s₆−s₅ = 1.00 cm 恒定 ✓（= aT²）'
  let ly = y0 + 3 * (chh + cgap) + 2
  box(ctx, x, ly, w, 24, { fill: v.ds ? '#F1F8E9' : '#F8FAFC', stroke: v.ds ? '#A5D6A7' : '#E3EAF2', lw: 1.2, r: 7 })
  txt(ctx, v.ds ? dsTxt : 'Δs = s₂ − s₁ = ？ 逐段相减看看', x + 9, ly + 12.5, { color: v.ds ? '#1B5E20' : '#90A4AE', fs: fitTxt(ctx, dsTxt, w - 16, 9.2, 800), weight: 800 })
  ly += 24 + 6
  box(ctx, x, ly, w, 62, { fill: v.formula ? '#E8F5E9' : '#F8FAFC', stroke: v.formula ? '#66BB6A' : '#E3EAF2', lw: v.formula ? 1.5 : 1.1, r: 8 })
  if (v.formula) {
    txt(ctx, 'a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (3T)²', x + 9, ly + 14, { color: '#1B5E20', fs: 9.6, weight: 900, font: MONO })
    txt(ctx, '= (19.50 − 10.50)×10⁻² m ÷ (0.30 s)²', x + 9, ly + 31, { color: '#1B5E20', fs: 9.2, weight: 800, font: MONO })
    txt(ctx, `= 9.00 cm ÷ 0.09 s² = ${accelByDiff(HOOKS_T1).toFixed(2)} m/s²`, x + 9, ly + 48, { color: '#2E7D32', fs: 10.6, weight: 900, font: MONO })
  } else {
    txt(ctx, '前 3 段一组、后 3 段一组逐差：', x + 9, ly + 18, { color: '#90A4AE', fs: 9.4, weight: 800 })
    txt(ctx, 'a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (3T)²', x + 9, ly + 40, { color: '#B0BEC5', fs: 9.6, weight: 800, font: MONO })
  }
  ly += 62 + 6
  if (v.chart) drawVtChart(ctx, x, ly, w, 188 - ly, HOOKS_T1)

  const si = Math.max(0, v.sweep)
  let pl, tone
  if (t < S2_G1) { pl = ['量出 6 段位移 s₁…s₆（cm）', '相邻两段相减：Δs = s₂−s₁ = …']; tone = 'info' }
  else if (t < S2_P2) { pl = [`s${SUB_DIGITS[si]} = ${(ST2.s[si] * 100).toFixed(2)} cm（读数保留两位小数）`, 'cm ÷ 100 = m，代入前先化单位']; tone = 'info' }
  else if (t < S2_P4) { pl = ['Δs = s₂−s₁ = 3.50−2.50 = 1.00 cm', '5 个差都相等 → Δs = aT² 恒定']; tone = 'calc' }
  else if (t < S2_P5) { pl = ['a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²', '= (19.50−10.50)cm ÷ 0.09 s² = 1.00 m/s²']; tone = 'good' }
  else { pl = ['v-t 图像：倾斜直线，斜率 = a = 1.00 m/s²', '与 F/M = 1.0 N ÷ 1.0 kg = 1.00 m/s² 一致']; tone = 'good' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ④ 易错辨析                                                          */
/* ================================================================== */
function step3View(t) {
  const idx = Math.min(S3.length - 1, Math.floor(t / S3_SD))
  const lt = t - idx * S3_SD
  return { idx, lt, card: S3[idx], reveal: lt >= 0.8 }
}

function drawStep3(ctx, t, clock) {
  const v = step3View(t)
  const c3 = v.card
  if (v.idx === 0) {
    drawApparatus(ctx, { hooks: HOOKS_T1, x: 0.14, tSim: 0.34, powered: true, moving: false, clock, letters: false })
  } else if (v.idx === 1) {
    drawApparatus(ctx, { hooks: HOOKS_T1, x: v.reveal ? 0.06 : 0, tSim: v.reveal ? 0.12 : 0, powered: true, moving: v.reveal, clock, letters: false })
  } else {
    drawTape(ctx, {
      segHL: v.reveal ? [1, 2] : null,
      dotHL: v.reveal ? 3 : null,
      brackets: v.reveal ? [{ k1: 2, k2: 4, label: 'B→D：2T = 0.2 s', color: '#6A1B9A' }] : [],
    })
  }
  leftBadge(ctx, v.reveal ? c3.posBadge : c3.negBadge, v.reveal ? 'good' : 'info')

  const { x, w, y0 } = panelHead(ctx, '④ 易错辨析', '3 个常见错误说法 · 先想一想再看解析')
  const qh = 60
  box(ctx, x, y0, w, qh, { fill: '#FFFFFF', stroke: c3.accent, lw: 1.5, r: 9 })
  rr(ctx, x + 8, y0 + 7, 52, 18, 9)
  ctx.fillStyle = c3.accent
  ctx.fill()
  txt(ctx, c3.tag, x + 34, y0 + 16.5, { color: '#fff', fs: 9.6, weight: 900, align: 'center' })
  txt(ctx, `${v.idx + 1}/3`, x + w - 10, y0 + 16.5, { color: '#90A4AE', fs: 9, weight: 800, align: 'right', font: MONO })
  const qLines = wrapLines(ctx, c3.q, w - 20, 10.6, 800)
  qLines.slice(0, 2).forEach((ln, i) => txt(ctx, ln, x + 10, y0 + 37 + i * 15, { color: '#263238', fs: 10.6, weight: 800 }))

  const ay = y0 + qh + 8
  const ah = 124
  box(ctx, x, ay, w, ah, { fill: v.reveal ? '#FAFDFB' : '#F8FAFC', stroke: v.reveal ? '#A5D6A7' : '#E3EAF2', lw: 1.3, r: 9 })
  if (!v.reveal) {
    txt(ctx, '🤔 想一想：这个说法对吗？', x + w / 2, ay + 34, { color: '#90A4AE', fs: 11.4, weight: 800, align: 'center' })
    txt(ctx, '结合左侧演示的读数来判断，稍后揭晓', x + w / 2, ay + 58, { color: '#B0BEC5', fs: 9.2, weight: 700, align: 'center' })
  } else {
    txt(ctx, c3.ans, x + 10, ay + 18, { color: '#C62828', fs: 11.2, weight: 900 })
    const bLines = wrapLines(ctx, c3.body, w - 20, 9.5, 700)
    bLines.slice(0, 5).forEach((ln, i) => txt(ctx, ln, x + 10, ay + 38 + i * 14.6, { color: '#455A64', fs: 9.5, weight: 700 }))
  }
  if (v.reveal) {
    const cy = ay + ah + 8
    box(ctx, x, cy, w, 60, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.1, r: 8 })
    c3.calc.split('\n').slice(0, 3).forEach((ln, i) => {
      const fs = fitTxt(ctx, ln, w - 20, 8.8, 800, MONO)
      txt(ctx, ln, x + 10, cy + 13 + i * 16.5, { color: '#37474F', fs, weight: 800, font: MONO })
    })
    const ty = cy + 60 + 7
    box(ctx, x, ty, w, 24, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.1, r: 7 })
    txt(ctx, c3.tip, x + w / 2, ty + 12.5, { color: '#1B5E20', fs: fitTxt(ctx, c3.tip, w - 16, 9.4, 900), weight: 900, align: 'center' })
  }

  if (v.reveal) plate(ctx, c3.plate, 'good')
  else plate(ctx, ['🤔 先自己判断：这个说法对吗？', '提示：电源、放带顺序、T 与单位'], 'info')
}

/* ---------------- 底栏一句话（跟随演示节拍，不提前剧透） ---------------- */
function footText(step, t) {
  if (step === 0) {
    if (t < S0_ON) return '🤔 点迹为什么由密变疏？——打点计时器每 0.02 s 打一个点：相等时间内位移越来越大，说明小车在加速'
    if (t < S0_GO) return '先接通 50 Hz 交流电源：打点计时器立即以 0.02 s 的周期打点（顺序不能反：先通电、后放带）'
    if (t < S0_END) return '释放小车：钩码拉着小车加速前进，纸带被拖过限位孔，打点计时器同时打点——点迹由密变疏'
    return '纸带打好了：每 5 个点取 1 个计数点（O A B C D E F），相邻计数点的时间间隔 T = 5×0.02 s = 0.1 s'
  }
  if (step === 1) {
    if (t < S1_P0) return '🤔 想求纸带上 C 点的瞬时速度：直接测极短时间的位移？——用「中间时刻的瞬时速度 = 这段时间的平均速度」'
    if (t < S1_P1) return '看 B→D 整段：C 正好是这段时间（2T = 0.2 s）的中间时刻，只要量出 B→D 的位移再除以时间'
    if (t < S1_P2) return '量出 s₂ = 3.50 cm、s₃ = 4.50 cm：v_C = (s₂+s₃)/(2T) = (3.50+4.50)cm ÷ 0.2 s = 40.0 cm/s = 0.50 m/s'
    if (t < S1_P3) return '再选 D 点：C→E 的中间时刻是 D，同样用 v_D = (s₄+s₅)/(2T)——只量一段（如 s₃/T）不行，那是平均速度'
    if (t < S1_P4) return '量出 s₄ = 5.50 cm、s₅ = 6.50 cm：v_D = (s₄+s₅)/(2T) = 12.00 cm ÷ 0.2 s = 60.0 cm/s = 0.60 m/s'
    return '中间时刻的瞬时速度 = 这段时间内的平均速度：v_C = 0.50 m/s、v_D = 0.60 m/s（0.1 s 内增 0.10 m/s → 匀加速）'
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_G1) return '🤔 6 段位移 s₁…s₆ 都量出来了：相邻两段相减看看，差有什么规律？（Δs = s₂−s₁ = …）'
    if (t < S2_P2) {
      const i = Math.max(0, v.sweep)
      return `量第 ${i + 1} 段：s${SUB_DIGITS[i]} = ${(ST2.s[i] * 100).toFixed(2)} cm（刻度尺读数保留两位小数，cm 化成 m 要 ÷100）`
    }
    if (t < S2_P3) return '相邻位移差 Δs = s₂−s₁ = 3.50−2.50 = 1.00 cm，其余 4 个差也都相同 → Δs = aT² 恒定，小车做匀加速直线运动'
    if (t < S2_P4) return '用逐差法：前 3 段一组、后 3 段一组相减，6 段数据全部用上，减小偶然误差（分母是 (3T)²）'
    if (t < S2_P5) return 'a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)² = (19.50−10.50)×10⁻² m ÷ 0.09 s² = 1.00 m/s²（与 F/M = 1.0/1.0 一致）'
    return 'v-t 图像是一条倾斜直线，斜率 = 加速度 a = 1.00 m/s²；注意 T = 0.1 s、分母 (3T)²、cm 化成 m'
  }
  const v3 = step3View(t)
  if (v3.reveal) {
    return [
      '易错 A：打点计时器必须接 50 Hz 交流电（直流电不振动、打不出点），打点周期 0.02 s',
      '易错 B：必须先接通电源、后释放纸带；先放带会让开头缺一段点，s₁ 读不到',
      '易错 C：每 5 点取 1 计数点 → T = 0.1 s（不是 0.02 s）；逐差法分母 (3T)² = 0.09 s²；cm 化成 m',
    ][v3.idx]
  }
  return '🤔 想一想：这个说法对吗？结合左侧演示的读数来判断，稍后揭晓正确说法'
}

function drawStage(ctx, step, t, clock) {
  if (step === 0) drawStep0(ctx, t, clock)
  else if (step === 1) drawStep1(ctx, t)
  else if (step === 2) drawStep2(ctx, t)
  else drawStep3(ctx, t, clock)
}

function drawScene(ctx, step, t, clock) {
  fillBg(ctx)
  ctx.save()
  ctx.beginPath()
  ctx.rect(-360, -158, 720, 354)
  ctx.clip()
  drawStage(ctx, step, t, clock)
  ctx.restore()
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((s) => s.short), step, RIGHT_TIP[step])
  drawBottom(ctx, footText(step, t), 'good')
}

/* ---------------- 顶栏 / 底栏 ---------------- */
function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: fitTxt(ctx, title, 465, 12.8, 800), weight: 800 })
  if (rightTip) txt(ctx, rightTip, x + w - 16, y + 19, { color: '#607D8B', fs: 9.2, weight: 700, align: 'right' })
  const n = chips.length
  const gap = 8
  const cw = (w - 32 - gap * (n - 1)) / n
  chips.forEach((c, i) => {
    const cx = x + 16 + i * (cw + gap)
    const cy = y + 36
    const on = i === activeIdx
    const done = i < activeIdx
    rr(ctx, cx, cy, cw, 20, 10)
    ctx.fillStyle = on ? '#FB8C00' : done ? '#E8F5E9' : '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = on ? '#E65100' : done ? '#A5D6A7' : '#CFD8DC'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, `${done ? '✓ ' : ''}${c}`, cx + cw / 2, cy + 10.3, {
      color: on ? '#fff' : done ? '#2E7D32' : '#78909C', fs: 9.2, weight: 800, align: 'center',
    })
  })
}

function drawBottom(ctx, text, tone = 'info') {
  const x = -344
  const w = 688
  const y = 198
  const h = 34
  const map = {
    info: { fill: 'rgba(255,255,255,0.96)', stroke: '#E3EAF2', color: '#37474F' },
    good: { fill: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20' },
  }
  const c = map[tone] || map.info
  card(ctx, x, y, w, h, { r: 10, fill: c.fill, stroke: c.stroke, lw: 1.3 })
  const lines = wrapLines(ctx, text, w - 28, 11, 800)
  if (lines.length <= 1) {
    txt(ctx, lines[0] || '', x + w / 2, y + h / 2 + 0.5, { color: c.color, fs: 11.2, weight: 800, align: 'center' })
  } else {
    lines.slice(0, 2).forEach((ln, i) => txt(ctx, ln, x + w / 2, y + 11 + i * 13.5, { color: c.color, fs: 10, weight: 800, align: 'center' }))
  }
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满（640×352 设计区 + 右栏 2×2 实时卡）       */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
  good: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
}
const CLEAN_TITLES = [
  '① 器材与操作：纸带上的点为什么越来越稀？',
  '② 求瞬时速度：怎样求纸带上某点的瞬时速度？',
  '③ 逐差法求加速度：6 段位移藏着什么规律？',
  '④ 易错辨析：电源、放带顺序、计数点周期',
]
const CLEAN_CONDS = [
  '50 Hz 交流电 · 每 0.02 s 打一点 · 每 5 点取 1 计数点（T = 0.1 s）',
  '原理：匀变速直线运动中，中间时刻的瞬时速度 = 这段时间的平均速度',
  'T = 0.1 s · 6 段位移 s₁…s₆ · 相邻位移差 Δs = aT²',
  '3 个常见错误说法 · 先想一想再看解析',
]
const CLEAN_S3 = [
  {
    tag: '误区 A · 电源类型', accent: '#C62828',
    q: '打点计时器接直流电也能打点？',
    ans: '✗ 必须接 50 Hz 交流电',
    body: '电磁打点计时器靠 50 Hz 交变电流使振片振动，每 0.02 s 打一个点；接直流电振片不振动，打不出点。',
    calc: ['50 Hz 交流电 → 每 0.02 s 打一点', '每 5 点取 1 计数点 → T = 0.1 s'],
    tip: '记住：50 Hz 交流电，不是直流电',
  },
  {
    tag: '误区 B · 放带顺序', accent: '#E65100',
    q: '先释放纸带，再接通电源也行？',
    ans: '✗ 必须先通电、后放带',
    body: '先放纸带：开头一段没有打点，等于丢掉 s₁；结束要先断电再取纸带。',
    calc: ['正确：接通电源 → 释放小车 → 断电', '模型 a=1.00 m/s²：x = 0.2t + 0.5t²'],
    tip: '记住：先通电、后放带；结束先断电',
  },
  {
    tag: '误区 C · 周期与分母', accent: '#6A1B9A',
    q: '相邻计数点时间间隔 T = 0.02 s？逐差法分母是 T²？',
    ans: '✗ T = 0.1 s，分母 (3T)²；cm 要先化成 m',
    body: '0.02 s 是相邻“点”的间隔；每 5 点取 1 计数点后 T=0.1 s；6 段分两组逐差，分母 (3T)²=0.09 s²。',
    calc: ['[(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²', '= 9.00 cm ÷ 0.09 s² = 1.00 m/s²'],
    tip: 'T=0.1 s；分母 (3T)²；cm 化 m',
  },
]

function cFit(ctx, s, x, y, maxW, opts = {}) {
  let fs = opts.fs || 11.2
  const minFs = opts.minFs || 10.0
  const weight = opts.weight || 800
  const font = opts.font || FONT
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  while (fs > minFs && ctx.measureText(s).width > maxW) {
    fs -= 0.2
    ctx.font = `${weight} ${fs}px ${font}`
  }
  ctx.restore()
  txt(ctx, s, x, y, { ...opts, fs, align: opts.align || 'left', weight, font })
}
function cPanel(ctx, x, y, w, h, { fill = 'rgba(255,255,255,0.97)', stroke = '#DDE5ED', lw = 1.1, r = 10 } = {}) {
  ctx.save()
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = fill
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = lw
    ctx.stroke()
  }
  ctx.restore()
}
function drawCleanBg(ctx) {
  const g = ctx.createLinearGradient(0, CLEAN_TOP, 0, 226)
  g.addColorStop(0, '#F3F7FB')
  g.addColorStop(1, '#E9EFF6')
  ctx.fillStyle = g
  ctx.fillRect(-320, CLEAN_TOP, 640, 352)
}
function drawCleanTop(ctx, step, status, tone = 'info') {
  const t = CLEAN_TONE[tone] || CLEAN_TONE.info
  cPanel(ctx, -314, -123, 354, 28, { fill: 'rgba(20,27,34,0.90)', stroke: 'rgba(255,255,255,0.20)', r: 10 })
  cFit(ctx, CLEAN_TITLES[step], -302, -109, 330, { fs: 11.5, weight: 900, color: '#ECEFF1', minFs: 10.4 })
  cPanel(ctx, 48, -123, 266, 28, { fill: t.fill, stroke: t.stroke, r: 10 })
  cFit(ctx, status, 181, -109, 244, { fs: 10.8, weight: 800, color: t.color, align: 'center', minFs: 10.0 })
}
function drawCleanCond(ctx, text) {
  ctx.save()
  ctx.font = `800 10.6px ${FONT}`
  const w = Math.min(604, ctx.measureText(text).width + 28)
  cPanel(ctx, -w / 2, -91, w, 20, { fill: 'rgba(255,255,255,0.82)', stroke: '#C9D6E2', r: 10 })
  cFit(ctx, text, 0, -81, w - 16, { fs: 10.6, weight: 800, color: '#37474F', align: 'center', minFs: 10.0 })
  ctx.restore()
}
function drawCleanFoot(ctx, text) {
  const maxW = 604
  let fs = 12.2
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const tw = ctx.measureText(text).width
  if (tw + 36 > maxW) fs = Math.max(10.2, (12.2 * (maxW - 36)) / Math.max(1, tw))
  ctx.restore()
  cPanel(ctx, -maxW / 2, 198, maxW, 23.4, { fill: 'rgba(18,24,30,0.90)', stroke: 'rgba(255,255,255,0.16)', r: 11.7 })
  cFit(ctx, text, 0, 209.8, maxW - 24, { fs, weight: 800, color: '#FFFFFF', align: 'center', minFs: 10.0 })
}

function cleanStatus(step, t) {
  if (step === 0) {
    if (t < S0_ON) return ['待演示：点迹为什么由密变疏？', 'info']
    if (t < S0_GO) return ['① 接通 50 Hz 交流电：每 0.02 s 打一点', 'info']
    if (t < S0_END) return ['② 释放小车：点迹由密变疏', 'info']
    return ['✓ 点迹由密变疏 → 小车做加速运动', 'ok']
  }
  if (step === 1) {
    if (t < S1_P0) return ['待演示：怎样求 C 点瞬时速度？', 'info']
    if (t < S1_P1) return ['取 B→D 整段：C 是中间时刻', 'info']
    if (t < S1_P2) return ['量出 s₂=3.50、s₃=4.50 cm', 'info']
    if (t < S1_P3) return ['v_C = 0.50 m/s ✓ 换 D 点', 'ok']
    if (t < S1_P4) return ['取 C→E：量 s₄=5.50、s₅=6.50 cm', 'info']
    return ['v_C=0.50 · v_D=0.60 m/s ✓', 'ok']
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_G1) return ['待演示：6 段位移藏着什么规律？', 'info']
    if (t < S2_P2) {
      const i = Math.max(0, v.sweep)
      return [`逐段量：s${SUB_DIGITS[i]} = ${(ST2.s[i] * 100).toFixed(2)} cm`, 'info']
    }
    if (t < S2_P3) return ['Δs = 1.00 cm 处处相等 → 匀加速', 'ok']
    if (t < S2_P4) return ['前 3 段一组、后 3 段一组逐差', 'info']
    if (t < S2_P5) return ['a = 9.00 cm ÷ (0.30 s)² = 1.00 m/s²', 'ok']
    return ['✓ v-t 图像是倾斜直线，斜率 = a', 'ok']
  }
  const v3 = step3View(t)
  if (!v3.reveal) return [`易错 ${['A', 'B', 'C'][v3.idx]}：先想一想这个说法对吗？`, 'warn']
  return [[
    '误区 A：必须接 50 Hz 交流电 ✓',
    '误区 B：必须先通电、后放带 ✓',
    '误区 C：T = 0.1 s · 分母 (3T)² ✓',
  ][v3.idx], 'ok']
}
function cleanFoot(step, t) {
  if (step === 0) {
    if (t < S0_ON) return '点迹为什么由密变疏？每 0.02 s 打一点，相等时间内位移越来越大 → 小车加速'
    if (t < S0_GO) return '先接通 50 Hz 交流电源：先通电、后放带（顺序反了开头会缺点）'
    if (t < S0_END) return '释放小车：钩码拉小车加速，纸带被拖过限位孔，点迹由密变疏'
    return '纸带打好：每 5 点取 1 计数点 O A B C D E F，相邻计数点时间 T = 0.1 s'
  }
  if (step === 1) {
    if (t < S1_P0) return '中间时刻的瞬时速度 = 这段时间内的平均速度（只对匀变速成立）'
    if (t < S1_P1) return 'B→D 整段：C 正好是这段时间（2T = 0.2 s）的中间时刻'
    if (t < S1_P2) return 's₂=3.50 cm、s₃=4.50 cm → v_C = 8.00 cm ÷ 0.2 s = 0.50 m/s'
    if (t < S1_P3) return '再选 D 点：C→E 的中间时刻是 D，用 v_D = (s₄+s₅)/(2T)'
    if (t < S1_P4) return 's₄=5.50 cm、s₅=6.50 cm → v_D = 12.00 cm ÷ 0.2 s = 0.60 m/s'
    return 'v_C = 0.50 m/s、v_D = 0.60 m/s（0.1 s 内增 0.10 m/s → 匀加速）'
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_G1) return '量出 6 段位移 s₁…s₆（cm），相邻两段相减看 Δs 的规律'
    if (t < S2_P2) {
      const i = Math.max(0, v.sweep)
      return `量第 ${i + 1} 段：s${SUB_DIGITS[i]} = ${(ST2.s[i] * 100).toFixed(2)} cm（读数保留两位小数）`
    }
    if (t < S2_P3) return 'Δs = s₂−s₁ = 3.50−2.50 = 1.00 cm，其余也相等 → Δs = aT² 恒定'
    if (t < S2_P4) return '用逐差法：前 3 段一组、后 3 段一组相减，6 段数据全用，分母 (3T)²'
    if (t < S2_P5) return 'a = (19.50−10.50)×10⁻² m ÷ (0.30 s)² = 1.00 m/s²（与 F/M 一致）'
    return 'v-t 图像是倾斜直线，斜率 = a = 1.00 m/s²；T = 0.1 s、分母 (3T)²、cm 化成 m'
  }
  const v3 = step3View(t)
  if (!v3.reveal) return '🤔 想一想：这个说法对吗？结合左侧演示的读数判断，稍后揭晓正确说法'
  return [
    '易错 A：打点计时器必须接 50 Hz 交流电（直流不振动、不打点），打点周期 0.02 s',
    '易错 B：必须先接通电源、后释放纸带；先放带会让开头缺 s₁',
    '易错 C：每 5 点取 1 计数点 → T = 0.1 s；分母 (3T)² = 0.09 s²；cm 化成 m',
  ][v3.idx]
}

/* ---------- 暗场器材块 / 纸带块 ---------- */
/* 左右分栏：左侧暗场器材块加宽到 380，右侧白色说明卡收窄到 240（比例约 6:4） */
function drawCleanApparatusBlock(ctx, o) {
  const x = -314; const y = -60; const w = 380; const h = 242
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.clip()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  const rg = ctx.createRadialGradient(-124, -20, 20, -124, -20, 260)
  rg.addColorStop(0, 'rgba(255,214,150,0.10)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg
  ctx.fillRect(x, y, w, h)
  ctx.translate(-86, 39)
  ctx.scale(0.60, 0.60)
  drawUaApparatus(ctx, o)
  ctx.restore()
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.restore()
}
function drawCleanTapeBlock(ctx, o) {
  const x = -314; const y = -60; const w = 628; const h = 140
  cPanel(ctx, x, y, w, h, { fill: '#2C3238', stroke: '#1F262C', r: 10, lw: 1.4 })
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.clip()
  ctx.translate(0, 36)
  drawUaTapeView(ctx, {
    hooks: HOOKS_T1, y: 0, letters: true, showD: true, ruler: false,
    segHL: o.segHL, dotHL: o.dotHL,
    brackets: (o.brackets || []).map((b) => ({ ...b, yy: -62 })),
  })
  ctx.restore()
}

/* ---------- ① 器材与操作 ---------- */
function drawCleanStep0(ctx, t, clock) {
  const v = step0View(t)
  drawCleanApparatusBlock(ctx, { hooks: HOOKS_T1, x: v.x, tSim: v.tau, powered: v.powered, moving: v.moving, clock, letters: false })

  const x = 74; const y = -60; const w = 240; const h = 242
  cPanel(ctx, x, y, w, h)
  txt(ctx, '① 器材与操作', x + 12, y + 16, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, '50 Hz 打点 · 每 5 点取 1 计数点', x + 12, y + 31, { color: '#78909C', fs: 10.0, weight: 700 })
  const rows = [
    [t >= S0_ON, COL.blue, '接 50 Hz 交流电', 'f = 50 Hz → T₀ = 0.02 s'],
    [t >= S0_GO, COL.teal, '先接通电源，后释放纸带', '顺序反了：开头缺一段点'],
    [t >= 3.4, COL.orange, '点迹由密变疏', '相等时间内位移越来越大'],
    [t >= S0_END, COL.green, '每 5 点取 1 个计数点', 'O..F：T = 5×0.02 s = 0.1 s'],
  ]
  const ry0 = y + 40
  rows.forEach(([lit, accent, main, sub], i) => {
    const ry = ry0 + i * 32
    cPanel(ctx, x + 8, ry, w - 16, 28, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 7 })
    if (lit) { rr(ctx, x + 8, ry + 4, 3.4, 20, 1.7); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, main, x + 16, ry + 10, w - 34, { color: lit ? '#263238' : '#90A4AE', fs: 10.8, weight: 800, minFs: 9.8 })
    cFit(ctx, sub, x + 16, ry + 21.5, w - 34, { color: lit ? '#607D8B' : '#B0BEC5', fs: 10.0, weight: 700, minFs: 9.6 })
  })
  // 迷你纸带
  const tx = x + 10; const tw = w - 20; const ty = 150
  const sc = tw / 0.30
  ctx.fillStyle = '#FBF8F0'
  rr(ctx, tx, ty - 8, tw, 16, 3); ctx.fill()
  ctx.strokeStyle = '#CFC7B5'; ctx.lineWidth = 1
  rr(ctx, tx, ty - 8, tw, 16, 3); ctx.stroke()
  const dots = rawDots(HOOKS_T1, v.tau)
  dots.forEach((d) => {
    const px = tx + d.x * sc
    if (px > tx + tw - 2) return
    ctx.beginPath()
    ctx.arc(px, ty, d.counting ? 2.4 : 1.2, 0, Math.PI * 2)
    ctx.fillStyle = d.counting ? '#1B2025' : '#4A5560'
    ctx.fill()
  })
  if (v.ended) {
    for (let k = 0; k < N_POINTS; k += 1) {
      txt(ctx, pointName(k), tx + ST2.d[k] * sc, ty - 16, { color: '#1565C0', fs: 10.4, weight: 900, align: 'center' })
    }
  }
  const cap = v.ended ? '计数点 O..F · T = 0.1 s' : (v.tau > 0 ? '50 Hz：每 0.02 s 打一点' : '白色纸带（等待打点）')
  cFit(ctx, cap, x + w / 2, y + h - 12, w - 20, { color: '#607D8B', fs: 10.0, weight: 800, align: 'center', minFs: 9.8 })
}

/* ---------- ② 求瞬时速度 ---------- */
function drawCleanStep1(ctx, t) {
  const v = step1View(t)
  let dotHL = null; let brackets = []; let segHL = null
  if (v.showC) {
    dotHL = 3
    brackets = [{ k1: 2, k2: 4, label: 'B→D：2T = 0.2 s', color: '#1E88E5' }]
    if (v.cNum) segHL = [1, 2]
  } else if (v.showD) {
    dotHL = 4
    brackets = [{ k1: 3, k2: 5, label: 'C→E：2T = 0.2 s', color: '#00897B' }]
    if (v.dNum) segHL = [3, 4]
  }
  drawCleanTapeBlock(ctx, { segHL, dotHL, brackets })

  const y = 88; const h = 94; const w = 310
  const drawCard = (x, accent, title, line2, hint, val, on, bigOn) => {
    cPanel(ctx, x, y, w, h, { fill: '#FFFFFF', stroke: on ? accent : '#DDE5ED', lw: on ? 1.7 : 1.1 })
    if (on) { rr(ctx, x, y + 7, 3.8, h - 14, 1.9); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, title, x + 12, y + 18, w - 24, { color: on ? '#263238' : '#90A4AE', fs: 11.2, weight: 900, font: MONO, minFs: 10.2 })
    cFit(ctx, line2, x + 12, y + 39, w - 24, { color: on ? '#455A64' : '#B0BEC5', fs: 10.4, weight: 800, font: FONT, minFs: 9.9 })
    cFit(ctx, hint, x + 12, y + 55, w - 24, { color: on ? '#546E7A' : '#B0BEC5', fs: 10.2, weight: 700, minFs: 9.8 })
    txt(ctx, bigOn ? val : '—', x + w - 12, y + 77, { color: bigOn ? accent : '#B0BEC5', fs: bigOn ? 16.5 : 14, weight: 900, align: 'right', font: MONO })
  }
  drawCard(-314, COL.blue, 'v_C = (s₂+s₃) / (2T)',
    v.cNum ? 's₂+s₃ = 3.50+4.50 = 8.00 cm' : '取 B→D：C 是这段时间的中点',
    v.cNum ? '8.00 cm ÷ 0.2 s = 40.0 cm/s' : '2T = 2×0.1 s = 0.2 s（中间时刻）', '0.50 m/s', t >= S1_P0, v.cRes)
  drawCard(4, COL.teal, 'v_D = (s₄+s₅) / (2T)',
    v.dNum ? 's₄+s₅ = 5.50+6.50 = 12.00 cm' : '取 C→E：D 是这段时间的中点',
    v.dNum ? '12.00 cm ÷ 0.2 s = 60.0 cm/s' : '2T = 2×0.1 s = 0.2 s（中间时刻）', '0.60 m/s', t >= S1_P3, v.dRes)
}

/* ---------- ③ 逐差法（含 v-t 图卡） ---------- */
function drawCleanVt(ctx, x, y, w, h, hooks) {
  cPanel(ctx, x, y, w, h, { fill: '#FFFFFF', stroke: '#CFD8DC', lw: 1.2 })
  txt(ctx, '📈 v-t 图像', x + 14, y + 18, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, '斜率 Δv/Δt = a = 1.00 m/s²', x + w - 12, y + 18, { color: '#E65100', fs: 10.6, weight: 800, align: 'right', font: FONT })
  const pts = vtPoints(hooks)
  const ox = x + 52
  const oy = y + h - 34
  const cw = w - 74
  const ch = h - 76
  const tMax = 0.5; const vMin = 0.15; const vMax = 0.75
  const px = (tt) => ox + (tt / tMax) * cw
  const py = (vv) => oy - ((vv - vMin) / (vMax - vMin)) * ch
  ctx.save()
  ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(ox, oy); ctx.lineTo(ox + cw + 4, oy)
  ctx.moveTo(ox, oy); ctx.lineTo(ox, oy - ch - 2)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 't/s', ox + cw + 4, oy + 13, { color: '#607D8B', fs: 10.2, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'v/(m·s⁻¹)', ox + 4, oy - ch - 10, { color: '#607D8B', fs: 10.2, weight: 700 })
  for (let i = 1; i <= 4; i += 1) {
    const tt = i * 0.1
    txt(ctx, tt.toFixed(1), px(tt), oy + 11, { color: '#78909C', fs: 10.2, align: 'center', font: MONO, weight: 700 })
  }
  ;[0.3, 0.5, 0.7].forEach((vv) => txt(ctx, vv.toFixed(1), ox - 7, py(vv), { color: '#78909C', fs: 10.2, align: 'right', font: MONO, weight: 700 }))
  ctx.save()
  ctx.strokeStyle = '#E65100'; ctx.lineWidth = 1.8
  ctx.beginPath()
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(px(p.t), py(p.v)); else ctx.lineTo(px(p.t), py(p.v)) })
  ctx.stroke()
  ctx.restore()
  pts.forEach((p) => {
    ctx.beginPath()
    ctx.arc(px(p.t), py(p.v), p.measured ? 3.6 : 3.0, 0, Math.PI * 2)
    ctx.fillStyle = p.measured ? '#1565C0' : '#90A4AE'
    ctx.fill()
    txt(ctx, pointName(p.k), px(p.t), py(p.v) - 12, { color: '#1565C0', fs: 10.4, weight: 800, align: 'center' })
  })
}
function drawCleanStep2(ctx, t) {
  const v = step2View(t)
  if (v.chart) {
    // v-t 图阶段：左侧大图 + 右侧结果卡
    drawCleanVt(ctx, -314, -60, 358, 242, HOOKS_T1)
    const x = 52; const y = -60; const w = 262; const h = 242
    cPanel(ctx, x, y, w, h)
    txt(ctx, '③ 逐差法结果', x + 12, y + 18, { color: '#263238', fs: 11.4, weight: 900 })
    const cw = (w - 30) / 2
    for (let i = 0; i < 6; i += 1) {
      const col = i % 2; const row = Math.floor(i / 2)
      const cx = x + 12 + col * (cw + 6); const cy = y + 30 + row * 34
      cPanel(ctx, cx, cy, cw, 30, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.0, r: 6 })
      txt(ctx, `s${SUB_DIGITS[i]}`, cx + 7, cy + 15.5, { color: i < 3 ? COL.blue : COL.orange, fs: 10.8, weight: 900, font: MONO })
      txt(ctx, `${(ST2.s[i] * 100).toFixed(2)} cm`, cx + cw - 6, cy + 15.5, { color: '#263238', fs: 10.6, weight: 800, align: 'right', font: MONO })
    }
    cPanel(ctx, x + 12, y + 140, w - 24, 26, { fill: '#F1F8E9', stroke: '#A5D6A7', lw: 1.0, r: 7 })
    txt(ctx, 'Δs = 1.00 cm 恒定 ✓（= aT²）', x + w / 2, y + 153, { color: '#1B5E20', fs: 10.6, weight: 900, align: 'center' })
    cPanel(ctx, x + 12, y + 172, w - 24, 58, { fill: '#E8F5E9', stroke: '#66BB6A', lw: 1.4, r: 8 })
    txt(ctx, 'a = 1.00 m/s²', x + w / 2, y + 194, { color: '#1B5E20', fs: 16.5, weight: 900, align: 'center', font: MONO })
    txt(ctx, '逐差法（6 段数据全用）', x + w / 2, y + 217, { color: '#2E7D32', fs: 10.4, weight: 800, align: 'center' })
    return
  }
  const segHL = v.sweep >= 0 ? [v.sweep] : null
  const brackets = v.brackets
    ? [
      { k1: 0, k2: 3, label: '前三段 s₁+s₂+s₃', color: '#1E88E5' },
      { k1: 3, k2: 6, label: '后三段 s₄+s₅+s₆', color: '#EF6C00' },
    ]
    : []
  drawCleanTapeBlock(ctx, { segHL, brackets })
  if (v.formula) {
    const x = -314; const y = 88; const w = 628; const h = 94
    cPanel(ctx, x, y, w, h, { fill: '#E8F5E9', stroke: '#66BB6A', lw: 1.5 })
    txt(ctx, 'a = [(s₄+s₅+s₆) − (s₁+s₂+s₃)] / (3T)²', x + 14, y + 18, { color: '#1B5E20', fs: 11.4, weight: 900, font: MONO })
    txt(ctx, '= (19.50 − 10.50)×10⁻² m ÷ (0.30 s)²', x + 14, y + 41, { color: '#1B5E20', fs: 10.8, weight: 800, font: MONO })
    txt(ctx, `= 9.00 cm ÷ 0.09 s² = ${accelByDiff(HOOKS_T1).toFixed(2)} m/s²`, x + 14, y + 70, { color: '#2E7D32', fs: 14.5, weight: 900, font: MONO })
    return
  }
  // 6 段位移 + Δs 校验
  const cw = (628 - 12) / 3
  for (let i = 0; i < 6; i += 1) {
    const col = i % 3; const row = Math.floor(i / 3)
    const cx = -314 + col * (cw + 6); const cy = 88 + row * 30
    const lit = v.litCells(i)
    const accent = row === 0 ? COL.blue : COL.orange
    cPanel(ctx, cx, cy, cw, 26, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 6 })
    txt(ctx, `s${SUB_DIGITS[i]}`, cx + 9, cy + 13.5, { color: lit ? accent : '#B0BEC5', fs: 10.8, weight: 900, font: MONO })
    txt(ctx, lit ? `${(ST2.s[i] * 100).toFixed(2)} cm` : '— cm', cx + cw - 9, cy + 13.5, { color: lit ? '#263238' : '#B0BEC5', fs: 10.8, weight: 900, align: 'right', font: MONO })
  }
  const dsTxt = 'Δs = s₂−s₁ = … = s₆−s₅ = 1.00 cm 恒定 ✓（= aT²）'
  cPanel(ctx, -314, 150, 628, 30, { fill: v.ds ? '#F1F8E9' : '#F8FAFC', stroke: v.ds ? '#A5D6A7' : '#E3EAF2', lw: 1.2, r: 7 })
  cFit(ctx, v.ds ? dsTxt : 'Δs = s₂ − s₁ = ？ 逐段相减看看', 0, 165, 596, { color: v.ds ? '#1B5E20' : '#90A4AE', fs: 10.8, weight: 800, align: 'center', minFs: 10.0 })
}

/* ---------- ④ 易错辨析 ---------- */
function drawCleanInfoCard(ctx, s3, idx, reveal) {
  const x = 74; const y = -60; const w = 240; const h = 242
  cPanel(ctx, x, y, w, h)
  ctx.save()
  ctx.font = `900 10.2px ${FONT}`
  const tw = Math.min(152, ctx.measureText(s3.tag).width + 20)
  ctx.restore()
  cPanel(ctx, x + 10, y + 10, tw, 20, { fill: s3.accent, stroke: '', r: 10 })
  txt(ctx, s3.tag, x + 10 + tw / 2, y + 20.5, { color: '#FFFFFF', fs: 10.2, weight: 900, align: 'center' })
  txt(ctx, `${idx + 1}/3`, x + w - 10, y + 20, { color: '#90A4AE', fs: 10.4, weight: 800, align: 'right', font: MONO })
  const qLines = wrapLines(ctx, s3.q, w - 22, 11.0, 800)
  qLines.slice(0, 2).forEach((ln, i) => txt(ctx, ln, x + 11, y + 44 + i * 14.5, { color: '#263238', fs: 11.0, weight: 900 }))
  const by = y + 64; const bh = 132
  cPanel(ctx, x + 10, by, w - 20, bh, { fill: reveal ? '#FAFDFB' : '#F8FAFC', stroke: reveal ? '#A5D6A7' : '#E3EAF2', lw: 1.2, r: 8 })
  if (!reveal) {
    txt(ctx, '🤔 想一想：这个说法对吗？', x + w / 2, by + 54, { color: '#90A4AE', fs: 10.8, weight: 800, align: 'center' })
    txt(ctx, '结合左侧读数判断，稍后揭晓', x + w / 2, by + 78, { color: '#B0BEC5', fs: 10.0, weight: 700, align: 'center' })
  } else {
    const bw = w - 36
    const lx = x + 18
    let yy = by + 17
    const aLines = wrapLines(ctx, s3.ans, bw, 10.6, 900).slice(0, 3)
    aLines.forEach((ln, i) => txt(ctx, ln, lx, yy + i * 14.0, { color: '#C62828', fs: 10.6, weight: 900 }))
    yy += aLines.length * 14.0 + 5
    const bLines = wrapLines(ctx, s3.body, bw, 10.2, 700).slice(0, 4)
    bLines.forEach((ln, i) => txt(ctx, ln, lx, yy + i * 13.4, { color: '#455A64', fs: 10.2, weight: 700 }))
    yy += bLines.length * 13.4 + 4
    s3.calc.slice(0, 2).forEach((ln, i) => {
      if (yy + i * 12.8 <= by + bh - 8) {
        cFit(ctx, ln, lx, yy + i * 12.8, bw, { color: '#37474F', fs: 9.8, weight: 800, font: MONO, minFs: 8.6 })
      }
    })
  }
  cPanel(ctx, x + 10, y + 202, w - 20, 28, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.1, r: 7 })
  cFit(ctx, reveal ? s3.tip : '提示：电源 / 放带 / 周期与分母', x + w / 2, y + 216.5, w - 32, {
    color: reveal ? '#1B5E20' : '#90A4AE', fs: 10.4, weight: 900, align: 'center', minFs: 9.6,
  })
}
function drawCleanStep3(ctx, t, clock) {
  const v = step3View(t)
  const s3 = CLEAN_S3[v.idx]
  if (v.idx === 0) {
    drawCleanApparatusBlock(ctx, { hooks: HOOKS_T1, x: 0.14, tSim: 0.34, powered: true, moving: false, clock, letters: false })
    drawCleanInfoCard(ctx, s3, 0, v.reveal)
    return
  }
  if (v.idx === 1) {
    drawCleanApparatusBlock(ctx, { hooks: HOOKS_T1, x: v.reveal ? 0.06 : 0, tSim: v.reveal ? 0.12 : 0, powered: true, moving: v.reveal, clock, letters: false })
    drawCleanInfoCard(ctx, s3, 1, v.reveal)
    return
  }
  // 误区 C：纸带全宽 + 底部解析卡
  drawCleanTapeBlock(ctx, {
    segHL: v.reveal ? [1, 2] : null,
    dotHL: v.reveal ? 3 : null,
    brackets: v.reveal ? [{ k1: 2, k2: 4, label: 'B→D：2T = 0.2 s', color: '#6A1B9A' }] : [],
  })
  const x = -314; const y = 88; const w = 628; const h = 94
  cPanel(ctx, x, y, w, h, { fill: v.reveal ? '#FAFDFB' : '#FFFFFF', stroke: v.reveal ? '#A5D6A7' : '#DDE5ED', lw: 1.3 })
  ctx.save()
  ctx.font = `900 10.2px ${FONT}`
  const tw = ctx.measureText(s3.tag).width + 20
  ctx.restore()
  cPanel(ctx, x + 12, y + 10, tw, 20, { fill: s3.accent, stroke: '', r: 10 })
  txt(ctx, s3.tag, x + 12 + tw / 2, y + 20.5, { color: '#FFFFFF', fs: 10.2, weight: 900, align: 'center' })
  txt(ctx, '3/3', x + w - 12, y + 20, { color: '#90A4AE', fs: 10.2, weight: 800, align: 'right', font: MONO })
  if (!v.reveal) {
    txt(ctx, '🤔 想一想：相邻计数点间隔 T = 0.02 s？逐差法分母是 T²？', x + 14, y + 52, { color: '#455A64', fs: 11.4, weight: 900 })
    txt(ctx, '结合左侧纸带与读数判断，稍后揭晓正确说法', x + 14, y + 74, { color: '#90A4AE', fs: 10.4, weight: 700 })
    return
  }
  txt(ctx, s3.ans, x + 14, y + 50, { color: '#C62828', fs: 11.4, weight: 900 })
  cFit(ctx, s3.body, x + 14, y + 67.5, w - 28, { color: '#455A64', fs: 10.4, weight: 700, minFs: 9.8 })
  cFit(ctx, s3.calc[0], x + 14, y + 83.5, w - 28, { color: '#1B5E20', fs: 10.4, weight: 900, font: MONO, minFs: 9.8 })
}

function drawCleanScene(ctx, step, t, clock) {
  drawCleanBg(ctx)
  if (step === 0) drawCleanStep0(ctx, t, clock)
  else if (step === 1) drawCleanStep1(ctx, t)
  else if (step === 2) drawCleanStep2(ctx, t)
  else drawCleanStep3(ctx, t, clock)
  const [status, tone] = cleanStatus(step, t)
  drawCleanTop(ctx, step, status, tone)
  drawCleanCond(ctx, CLEAN_CONDS[step])
  drawCleanFoot(ctx, cleanFoot(step, t))
}

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  return { done }
}

/* ================================================================== */
export default function UniformAccelScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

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
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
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
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      if (cleanRef.current) {
        const cw = canvas.width
        const k = canvas.clientWidth / CLEAN_VIEW_W
        const sc = k * Math.min(window.devicePixelRatio || 1, 2)
        ctx.save()
        ctx.setTransform(sc, 0, 0, sc, cw / 2, -CLEAN_TOP * sc)
        try {
          drawCleanScene(ctx, s.step, s.t, now / 1000)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -300, -100)
        }
        ctx.restore()
      } else {
        ctx.save()
        ctx.translate(R.W / 2, R.H / 2)
        drawScene(ctx, s.step, s.t, now / 1000)
        ctx.restore()
      }

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      // 每 0.1 s 或状态切换时刷新右侧栏：画布与 DOM 同帧同值
      const key = cleanRef.current
        ? `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 24)}`
        : `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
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
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    if (S.current.tab === 2) {
      setLabKey((k) => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done } = st
  const running = s.run && !done

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
    } else {
      cur.t = d
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：接电源 → 放纸带 → 打点由密变疏',
    '▶ 演示：中间时刻速度 = 平均速度，求 v_C、v_D',
    '▶ 演示：6 段位移逐差，求加速度 a',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：接通电源、释放小车、纸带打点…',
    '正在演示：量 s₂、s₃，求 v_C 与 v_D…',
    '正在演示：6 段位移逐段量、逐差相减求 a…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：通电 → 放带 → 点迹由密变疏',
    '▶ 演示：求中间时刻速度 v_C、v_D',
    '▶ 演示：逐差法求加速度 a',
    '▶ 演示：三个易错说法辨析',
  ]
  const CLEAN_RUN = [
    '正在演示：通电、释放、打点…',
    '正在演示：量 s₂、s₃ 求 v_C、v_D…',
    '正在演示：逐段量 s₁…s₆、逐差…',
    '正在演示：逐条辨析易错…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  const v1 = step1View(s.t)
  const v2 = step2View(s.t)
  const v3 = step3View(s.t)

  let liveItems
  if (step === 0) {
    const stateTxt = s.t < S0_ON ? '待接通电源' : s.t < S0_GO ? '已通电 · 打点中' : s.t < S0_END ? (compact ? '释放小车中…' : '释放小车：拖纸带加速') : '纸带打好 ✓'
    liveItems = [
      ['当前状态', stateTxt, s.t >= S0_END ? COL.green : COL.blue],
      ['打点周期 T₀', compact ? '0.02 s' : '0.02 s（50 Hz）', COL.orange],
      ['计数点间隔 T', s.t >= S0_END ? 'T = 0.1 s' : (compact ? '每 5 点取 1 点' : '每 5 点取 1 点'), COL.green],
    ]
  } else if (step === 1) {
    liveItems = [
      ['目标点', compact ? (v1.mode === 'C' ? 'C · B→D 中点' : 'D · C→E 中点') : (v1.mode === 'C' ? 'C（B→D 中点）' : 'D（C→E 中点）'), v1.mode === 'C' ? COL.blue : COL.teal],
      ['v_C = (s₂+s₃)/(2T)', v1.cRes ? fmtV(v1.vC) : '—', COL.blue],
      ['v_D = (s₄+s₅)/(2T)', v1.dRes ? fmtV(v1.vD) : '—', COL.teal],
    ]
  } else if (step === 2) {
    liveItems = [
      ['Δs 恒定？', v2.ds ? '1.00 cm ✓' : '—', COL.orange],
      ['逐差法 a', v2.formula ? '1.00 m/s²' : '—', COL.green],
      ['v-t 斜率', v2.chart ? '= a = 1.00' : '—', COL.blue],
    ]
  } else {
    const keys = compact ? ['50 Hz 交流', '先通电后放带', 'T=0.1 s · (3T)²'] : ['50 Hz 交流电', '先通电、后放带', 'T = 0.1 s · 分母 (3T)²']
    liveItems = [
      ['当前误区', ['A · 电源类型', 'B · 放带顺序', 'C · 周期与分母'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? COL.red : COL.orangeLt],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
    ]
  }
  let liveItemsClean
  if (step === 0) {
    const stateTxt = s.t < S0_ON ? '待接通电源' : s.t < S0_GO ? '已通电·打点中' : s.t < S0_END ? '释放小车中' : '纸带打好 ✓'
    liveItemsClean = [
      ['当前状态', stateTxt, s.t >= S0_END ? COL.green : COL.blue],
      ['打点周期 T₀', '0.02 s', COL.orange],
      ['计数点间隔 T', s.t >= S0_END ? 'T = 0.1 s' : '—', COL.green],
      ['纸带点迹', s.t >= S0_END ? '由密变疏 ✓' : s.t >= S0_GO ? '由密变疏' : '—', COL.teal],
    ]
  } else if (step === 1) {
    liveItemsClean = [
      ['目标点', v1.mode === 'C' ? 'C · B→D' : 'D · C→E', v1.mode === 'C' ? COL.blue : COL.teal],
      ['中间时刻', v1.mode === 'C' ? 'B→D 中点' : 'C→E 中点', COL.purple],
      ['v_C = (s₂+s₃)/(2T)', v1.cRes ? fmtV(v1.vC) : '—', COL.blue],
      ['v_D = (s₄+s₅)/(2T)', v1.dRes ? fmtV(v1.vD) : '—', COL.teal],
    ]
  } else if (step === 2) {
    const sweepTxt = v2.sweep >= 0
      ? `s${SUB_DIGITS[Math.max(0, v2.sweep)]}=${(ST2.s[Math.max(0, v2.sweep)] * 100).toFixed(2)}cm`
      : v2.formula ? '2.50…7.50cm' : '待测量'
    liveItemsClean = [
      ['Δs 恒定？', v2.ds ? '1.00 cm ✓' : '—', COL.orange],
      ['逐差法 a', v2.formula ? '1.00 m/s²' : '—', COL.green],
      ['v-t 斜率', v2.chart ? '= a = 1.00' : '—', COL.blue],
      ['6 段位移', sweepTxt, COL.purple],
    ]
  } else {
    const keys = ['50 Hz 交流', '先通电后放带', 'T=0.1 s·(3T)²']
    const remind = ['直流电不打点', '否则开头缺 s₁', 'cm 化成 m']
    liveItemsClean = [
      ['当前误区', ['① 电源', '② 放带顺序', '③ 周期分母'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 错误' : '待揭晓', v3.reveal ? COL.red : '#90A4AE'],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
      ['提醒', v3.reveal ? remind[v3.idx] : '—', COL.purple],
    ]
  }

  const footNote = compact
    ? '口径：50 Hz 交流 · T = 0.1 s · M = 1.0 kg · 钩码 0.5 N/只 · 忽略摩擦'
    : '口径：打点计时器 50 Hz 交流电（打点周期 0.02 s），每 5 个点取 1 个计数点 → T = 0.1 s；纸带 7 个计数点 O A B C D E F、6 段位移 s₁…s₆；小车总质量 M = 1.0 kg，每只钩码 50 g（g = 10 N/kg → 0.5 N/只），忽略摩擦、滑轮与纸带阻力：F = 0.5n N、a = F/M = 0.50/1.00/1.50 m/s²；释放初速度 v₀ = 0.20 m/s，O 点为计时起点 d_k = v₀(kT) + ½a(kT)²。中间时刻速度 = 这段时间的平均速度（仅匀变速直线运动成立）；Δs = aT²；逐差法 a = [(s₄+s₅+s₆)−(s₁+s₂+s₃)]/(3T)²。'
  const title = '研究匀变速直线运动'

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
        <NbUniformAccelLab key={labKey} />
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
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
                  data-step={i}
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
                {PRIMARY_IDLE[step]}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollClean : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadClean : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '研究匀变速直线运动' : '⚙️ 研究匀变速直线运动'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '打点计时器 · 纸带 · 逐差法 · 易错' : '打点计时器 + 纸带读数 + 逐差法 + 易错辨析'}</div>}
              </div>
              <span style={{ ...styles.badge, ...(cleanLandscape ? styles.badgeClean : null) }}>{cleanLandscape ? '高一' : '高一必修一'}</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowClean } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) } : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact && !cleanLandscape ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean4 : null) }}>
              {(cleanLandscape ? liveItemsClean : liveItems).map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={cleanLandscape ? { fontSize: 10.0, color: '#78909C' } : null}>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.8 : compact ? 9.2 : 11, whiteSpace: cleanLandscape ? 'nowrap' : compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: cleanLandscape ? 1.3 : 1.35 }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {cleanPrimaryLabel}
              </button>
            )}

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0"><RichText text={LESSON.purpose} /></Section>
                <Section title="实验原理" color="#6A1B9A"><RichText text={LESSON.principle} /></Section>
                <Section title="实验器材" color="#0277BD"><RichText text={LESSON.apparatus} /></Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={CONCLUSION[step]} /></div></Section>
          </div>

          {!cleanLandscape && (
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
          </div>)}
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
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#EEF3F8', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0, background: '#EEF3F8' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollClean: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelHeadClean: { alignItems: 'center', marginBottom: 6 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelTitleClean: { fontSize: 15, lineHeight: 1.25, whiteSpace: 'nowrap' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  badgeClean: { fontSize: 10, padding: '3px 8px', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepRowClean: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 7 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  stepOnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveCardClean4: { gridTemplateColumns: 'repeat(2, minmax(0,1fr))', padding: '7px 7px', gap: 4, marginBottom: 7 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryClean: { padding: '8px 6px', fontSize: 11.5, lineHeight: '1.3', borderRadius: 9, boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}