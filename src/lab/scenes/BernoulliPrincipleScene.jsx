/**
 * BernoulliPrincipleScene.jsx — 「流体压强与流速的关系（伯努利原理）」场景（Tab1 四步演示 + Tab2 自己动手）
 *
 * Tab1 设计坐标 720×480（原点居中），与 Tab2 共用 bernoulliRig.js（A 管道 PPC 4、B 机翼 PPC 5、C 吹纸 PPC 6 px/cm）与 bernoulliModel.js。
 * 四步（抖音对标：反差钩子「吹纸靠拢」、控制变量 4 档流速 / 3 档风速、数据逐档出现、结论带条件 + 易错辨析）：
 *   ① 吹纸钩子：往两张纸中间吹气，分开还是靠拢？→ 靠拢（Δp = ½ρv² = 61.25 Pa，F = Δp·S ≈ 1.23 N）
 *   ② 变截面管道：细管 Ø20 mm（k = 4）不变，只改 v₁ = 0.20 / 0.30 / 0.40 / 0.50 m/s → 细处流速大、测压管液柱 h₂ 低（压强小）
 *   ③ 机翼升力：上凸下平 4° 不变，只改 v∞ = 4 / 8 / 12 m/s → F = 0.16 / 0.64 / 1.45 N（F ∝ v∞²），托盘示数 N = G − F
 *   ④ 易错辨析：倒置漏斗吹乒乓球不落 / 站台安全线与两船并行 / 「路程长所以流速大」的简化误讲 → 金句「流速大 → 压强小；是压不是吸」
 * 右侧六栏（实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论）全部走 RichText，关键文字 **加粗**（每段 ≤2 处）。
 */
import React, { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbBernoulliLab from './NbBernoulliLab'
import {
  PIPE_D2_DEFAULT, PIPE_HEAD_CM, PAPER_V_DEFAULT, WING_ALPHA_DEFAULT, WING_TYPE_DEFAULT,
  pipeState, wingState, paperState,
  formatSpeed, formatHeadCm, formatPa, formatForceN, formatKpa1, formatRatioNum, formatCl,
} from './bernoulliModel'
import {
  drawPipeScene, drawWingScene, drawPaperScene, drawFunnelBallSketch, drawPlatformSketch,
  PIPE_TUBE_A_X, PIPE_TUBE_B_X, PIPE_TUBE_TOP,
} from './bernoulliRig'
import { card, txt, rr, tagC } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480
const MONO = 'Consolas, "Courier New", monospace'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00695C'
const C_ORANGE = '#E65100'
const C_GREEN = '#2E7D32'

const ALL_PIPE = { tank: true, pipe: true, tubes: true, ruler: true }
const ALL_WING = { fan: true, scale: true, wing: true, anemo: true }
const ALL_PAPER = { stand: true, paperL: true, paperR: true, nozzle: true }

/* 演示阶段数据（口径见 bernoulliModel.js） */
const PIPE_STAGES = [0.2, 0.3, 0.4, 0.5] // 步骤②：细管 Ø20 mm 不变，只改粗段流速 v₁ (m/s)
const WING_STAGES = [4, 8, 12] // 步骤③：上凸下平 4° 不变，只改风速 v∞ (m/s)
const STEP_PIPE_SD = 2.4 // 步骤②每档时长
const STEP_WING_SD = 2.2 // 步骤③每档时长
const DUR = [5.4, STEP_PIPE_SD * 4 + 0.2, STEP_WING_SD * 3 + 0.2, 6.8]

/* ---------------- 音效（叮） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)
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
      o.connect(g)
      g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + t0)
      o.stop(audioCtx.currentTime + t0 + dur)
    }
    mk(1568, 0, 0.16)
    mk(2093, 0.07, 0.22)
  } catch { /* ignore */ }
}

/* ---------------- 侧栏文案（RichText：**加粗**，每段 ≤2 处） ---------------- */
const LESSON = {
  purpose: '探究**流体压强与流速**的关系：流速越大，压强越小；会用 **Δp = ½ρv²** 与升力 **F = Δp·S** 解释现象。',
  principle: '**伯努利原理**：在气体和液体中，流速越大的位置，压强越小。\n变截面管（水流）：**A₁v₁ = A₂v₂** → 细处流速大；理想液体 **p₁ + ½ρv₁² = p₂ + ½ρv₂²** → 细处压强小，测压管液柱更矮（h = p/ρg）。\n气体射流：纸间 Δp = **½ρv²**；机翼上下压强差 Δp = **½ρv∞²·C_L** → 升力 **F = Δp·S**。',
  apparatus: '**变截面玻璃管**（粗段 Ø40 mm，细段 Ø30/Ø20/Ø16 mm）、**高位水箱**、**两根测压管**、刻度尺（0–55 cm）；上凸下平/对称翼模型、**电风扇**、**托盘测力计**、风速计；两张纸条（10 cm × 20 cm）、铁架台、**吹气嘴**、U 形微压计。',
}

const STEPS = [
  { short: '① 吹纸钩子', name: '吹纸钩子' },
  { short: '② 变截面管', name: '变截面管' },
  { short: '③ 机翼升力', name: '机翼升力' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 吹纸钩子：纸会分开还是靠拢？',
  '② 变截面管道：只改 v₁ 看测压管液柱',
  '③ 机翼升力：只改风速 v∞ 看托盘示数',
  '④ 易错辨析：三个常考易错点',
]
const RIGHT_TIP = ['八年级 · 流体压强与流速', '控制变量：细管 Ø20 mm 不变（k = 4）', '控制变量：上凸下平、迎角 4° 不变', '理想模型 · 是“压”不是“吸”']

const STEP_GUIDE = [
  [
    '往两张纸**中间**吹气：两纸相距 4.0 cm，纸间风速 v = **10 m/s**，纸间压强降低 Δp = ½ρv² = **61.25 Pa**。',
    '纸间流速大 → 压强小；**外侧空气流速小、压强大**，把两张纸压向中间：纸**靠拢**，不是分开。',
    '估算：单张纸（S = 0.02 m²）内外压力差 F = Δp·S ≈ **1.23 N**，两张纸下端同时向内摆。',
  ],
  [
    '控制变量：细管 **Ø20 mm**（A₁/A₂ = 4）不变，只改粗段流速 v₁ = 0.20 / 0.30 / 0.40 / 0.50 m/s。',
    '粗段 Ø40 mm（A₁ = 12.57 cm²）、细段 Ø20 mm（A₂ = 3.14 cm²）：v₂ = **0.80 / 1.20 / 1.60 / 2.00 m/s**。',
    '测压管液柱 h₁ = **54.8 / 54.6 / 54.2 / 53.8 cm**，h₂ = **51.8 / 47.8 / 42.2 / 35.0 cm**：细处液柱更矮 → 压强更小。',
  ],
  [
    '控制变量：上凸下平机翼（S = 0.025 m²，G = 2.50 N）、迎角 **4°** 不变，只改风速 v∞ = 4 / 8 / 12 m/s。',
    '升力 F = ½ρv∞²·S·C_L = **0.16 / 0.64 / 1.45 N**；托盘测力计示数 N = G − F = **2.34 / 1.86 / 1.05 N**。',
    '风速 ×2 → 升力 ×4（0.16 → 0.64 N）：**F ∝ v∞²**；上方流速大、压强小，下方流速小、压强大。',
  ],
  [
    '✗ 倒置漏斗吹乒乓球：球**不会掉**——不是“吸”住的，是球下方（漏斗内）流速小、压强大，合力向上托住球。',
    '✗ 站台安全线：列车驶过，人与车之间空气**流速大、压强小**，外侧大气压把人（船）推向中间 → 不越安全线。',
    '✗「机翼上方路程长所以流速大」是等时到达的简化说法；真实升力来自**上下压强差**（气流下洗、环量），结论仍是「流速大、压强小」。',
  ],
]

const STEP_NOTES = [
  [
    '吹气时**只吹两纸之间**，不要斜对着纸面吹；两纸自然下垂、不要弯折。',
    '分析受力要**先找压力差**：纸间压强小、外侧压强大 → 外侧空气“压”着纸靠拢；不要写成“气流吸住了纸”。',
  ],
  [
    '**只改一个量**：改 v₁ 时细管不动；换细管时 v₁ 不动。总水头 H = 55 cm 恒定，理想液体不计损失。',
    '读数看**液柱弯月面**；p = ρgh 是表压（相对大气）；h₂ 永不为负（本台最低 6.2 cm）。',
  ],
  [
    '**只改一个量**：改风速时迎角、翼型不变；托盘示数 N 是压力读数（静止时 N = G = 2.50 N）。',
    '本台用理想薄翼模型 C_L = 2π·sin(α + α₀)（失速前）；真实机翼还与弯度、下洗、失速迎角有关。',
  ],
  [
    '判断“为什么”要抓住**流速大小 → 压强大小 → 压力差方向**，不要用“吸”解释。',
    '生活实例：飞机机翼、站台安全线、两船不能并排高速行驶、喷雾器、足球“香蕉球”。',
  ],
]

const CONCLUSION = [
  '往两张纸中间吹气，两纸**靠拢**（不是分开）。\n纸间风速 v = 10 m/s → Δp = ½ρv² = **61.25 Pa**，p内 = **101.26 kPa**，单张纸压力差 F = Δp·S ≈ **1.23 N**；外侧压强大把纸压向中间。',
  '细管 Ø20 mm（A₁/A₂ = 4）不变，v₁ = 0.20 / 0.30 / 0.40 / 0.50 m/s → v₂ = **0.80 / 1.20 / 1.60 / 2.00 m/s**，h₂ = **51.8 / 47.8 / 42.2 / 35.0 cm**，Δp = **300 / 675 / 1200 / 1875 Pa**。\n**A₁v₁ = A₂v₂**：截面小处流速大；**流速大处压强小**（h₁ > h₂，Δh = 3.00 → 18.75 cm）。',
  '上凸下平机翼 4°（S = 0.025 m²，G = 2.50 N），v∞ = 4 / 8 / 12 m/s → F = **0.16 / 0.64 / 1.45 N**，示数 N = **2.34 / 1.86 / 1.05 N**。\n**F ∝ v∞²**（风速 ×2 → 升力 ×4）；升力来自**上下压强差**：上方流速大、压强小，下方流速小、压强大。',
  '伯努利原理：在气体和液体中，**流速越大的位置，压强越小**。\n是“压”不是“吸”：纸靠拢、球不落、安全线、机翼升力，都是**压强大的一侧把物体压向流速大（压强小）的一侧**。\n口径：理想液体不可压缩、不计损失；气体按低速不可压缩流处理（ρ = 1.225 kg/m³，g = 10 N/kg）。',
]

const HANDS_ON = {
  goal: '用变截面管道、机翼升力、吹纸实验三台实验，自己控制变量测数据，探究「流速大 → 压强小」与升力：A₁v₁ = A₂v₂、Δp = ½ρv²、F = Δp·S',
  apparatus: [
    '变截面管道：高位水箱（H = 55 cm）+ 粗段 Ø40 mm + 细段 Ø30/Ø20/Ø16 mm + 两根测压管 + 刻度尺',
    '机翼升力：电风扇（0–12 m/s）+ 上凸下平/对称翼机翼模型（25 cm × 10 cm）+ 托盘测力计 + 风速计',
    '吹纸实验：铁架台 + 两张纸条（10 cm × 20 cm，间距 4.0 cm）+ 吹气嘴（小气泵 0–16 m/s）+ U 形微压计',
    '记录表与结论区（画布内 4 张读数卡 + 侧栏 4 格读数 + 记录表）',
  ],
  steps: [
    '选子实验台（🔬 管道 / ✈ 机翼 / 📄 吹纸），按顺序把 4 件器材逐件装配好（点器材卡或画布虚线框）',
    '管道台：固定细管 Ø20 mm，改 v₁ = 0.20 / 0.50 m/s 各「▶ 通水测量」→「✓ 记录」；再固定 v₁ = 0.40 m/s 换 Ø30 / Ø16 mm 各测一次',
    '机翼台：上凸下平、迎角 4°，换 v∞ = 4 / 8 / 12 m/s 各测一次；固定 v∞ = 8 m/s 换迎角 0° / 8°；再换「对称翼」测一次',
    '吹纸台：分别用 v = 6 / 10 / 14 m/s 吹气并记录，看 Δp 与 v² 的关系、两张纸靠拢程度的变化',
    '点「✓ 得出结论」，对照「流速与压强 / 升力与 v∞² / 压力差」结论；换条件后旧读数失效，须重新演一次',
  ],
  note: '一次只改一个量（改 v₁ 或换细管；改风速 / 迎角 / 翼型之一）。改条件自动回到静止态并清空读数，需重新「演」一遍才能记录。三台子台按写实比例绘制（PPC = 4 / 5 / 6 px/cm），U 形管液柱差放大 4× 显示、两纸靠拢幅度为定性示意。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  if (step === 0) {
    return { done, blow: easeInOut(clamp((t - 1.1) / 1.1)), reveal: clamp((t - 2.0) / 0.5), showAns: t >= 2.0 }
  }
  if (step === 1) {
    const idx = Math.min(3, Math.floor(t / STEP_PIPE_SD))
    const local = t - idx * STEP_PIPE_SD
    return { done, stage: idx, local, flow: easeInOut(clamp(local / 0.45)), grow: easeInOut(clamp((local - 0.12) / 1.05)), settled: local >= 1.25 }
  }
  if (step === 2) {
    const idx = Math.min(2, Math.floor(t / STEP_WING_SD))
    const local = t - idx * STEP_WING_SD
    return { done, stage: idx, local, flow: easeInOut(clamp(local / 0.55)), settled: local >= 1.0 }
  }
  return { done }
}

/* ================================================================== */
/* 绘制工具                                                             */
/* ================================================================== */
function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: 13.6, weight: 800 })
  if (rightTip) txt(ctx, rightTip, x + w - 16, y + 19, { color: '#607D8B', fs: 9.4, weight: 700, align: 'right' })
  const n = chips.length
  const gap = 8
  const cw = (w - 32 - gap * (n - 1)) / n
  chips.forEach((c, i) => {
    const cx = x + 16 + i * (cw + gap)
    const cy = y + 37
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
  const y = 196
  const h = 34
  const map = {
    info: { fill: 'rgba(255,255,255,0.96)', stroke: '#E3EAF2', color: '#37474F' },
    good: { fill: '#E8F5E9', stroke: '#A5D6A7', color: '#1B5E20' },
  }
  const c = map[tone] || map.info
  card(ctx, x, y, w, h, { r: 10, fill: c.fill, stroke: c.stroke, lw: 1.3 })
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: c.color, fs: 11.8, weight: 800, align: 'center' })
}

/* ---------------- ① 吹纸钩子 ---------------- */
function drawStep0(ctx, st, clock) {
  const ps = paperState({ v: PAPER_V_DEFAULT })
  ctx.save()
  ctx.translate(-96, 4)
  ctx.scale(0.76, 0.76)
  drawPaperScene(ctx, ps, { parts: ALL_PAPER, blow: st.blow, t: clock, showLabels: st.blow > 0.04, showFoot: false })
  ctx.restore()

  // 右侧揭晓卡
  card(ctx, 174, -140, 170, 300, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  if (!st.showAns) {
    txt(ctx, '🤔', 259, -102, { fs: 26, align: 'center' })
    txt(ctx, '纸会分开？', 259, -58, { fs: 15.5, weight: 900, align: 'center', color: '#455A64' })
    txt(ctx, '还是靠拢？', 259, -36, { fs: 15.5, weight: 900, align: 'center', color: '#455A64' })
    rr(ctx, 189, -8, 66, 30, 8)
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, 'A 分开', 222, 7.5, { fs: 11.5, weight: 800, align: 'center', color: '#607D8B' })
    rr(ctx, 263, -8, 66, 30, 8)
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, 'B 靠拢', 296, 7.5, { fs: 11.5, weight: 800, align: 'center', color: '#607D8B' })
    txt(ctx, '先猜一猜，再点「演示」→', 259, 44, { fs: 9.4, weight: 700, align: 'center', color: '#90A4AE' })
  } else {
    ctx.save()
    ctx.globalAlpha = st.reveal
    txt(ctx, '纸靠拢了！', 259, -108, { fs: 22, weight: 900, align: 'center', color: '#E65100' })
    txt(ctx, '✗ 分开    ✓ 靠拢', 259, -78, { fs: 11.5, weight: 800, align: 'center', color: '#2E7D32' })
    txt(ctx, '纸间：流速大', 188, -48, { fs: 10.6, weight: 800, color: '#B3321F' })
    txt(ctx, '→ 压强小', 198, -31, { fs: 10.6, weight: 800, color: '#B3321F' })
    txt(ctx, '外侧：流速小', 188, -6, { fs: 10.6, weight: 800, color: '#14508F' })
    txt(ctx, '→ 压强大', 198, 11, { fs: 10.6, weight: 800, color: '#14508F' })
    txt(ctx, '外侧把两纸压向中间', 259, 36, { fs: 10, weight: 800, align: 'center', color: '#37474F' })
    rr(ctx, 185, 52, 148, 78, 8)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, 'Δp = ½ρv²', 259, 68, { fs: 12, weight: 900, align: 'center', color: '#8A5A00', font: MONO })
    txt(ctx, '= 0.5×1.225×10² = 61.25 Pa', 259, 86, { fs: 8.6, weight: 800, align: 'center', color: '#6A4A12', font: MONO })
    txt(ctx, 'F = Δp·S = 61.25×0.02 ≈ 1.23 N', 259, 103, { fs: 8.6, weight: 800, align: 'center', color: '#6A4A12', font: MONO })
    txt(ctx, '（单张纸，S = 0.02 m²）', 259, 118, { fs: 7.8, weight: 700, align: 'center', color: '#8D6E63' })
    txt(ctx, `p内 = p₀ − Δp = ${formatKpa1(ps.pInPa)}`, 259, 142, { fs: 9.4, weight: 800, align: 'center', color: '#6A1B9A' })
    ctx.restore()
  }
}

/* ---------------- ② 变截面管道 ---------------- */
function drawStep1(ctx, st, clock) {
  const idx = st.stage
  const v1 = PIPE_STAGES[idx]
  const ps = pipeState({ v1, d2Mm: PIPE_D2_DEFAULT })
  const K = 0.66
  const TX = -72
  const TY = 26
  ctx.save()
  ctx.translate(TX, TY)
  ctx.scale(K, K)
  drawPipeScene(ctx, ps, { parts: ALL_PIPE, flow: st.flow, grow: st.grow, t: clock, showLabels: false, showFoot: false })
  ctx.restore()

  // 世界坐标标签：h₁ / h₂ 在测压管上方
  const h1 = PIPE_HEAD_CM + (ps.h1Cm - PIPE_HEAD_CM) * st.grow
  const h2 = PIPE_HEAD_CM + (ps.h2Cm - PIPE_HEAD_CM) * st.grow
  const xA = TX + PIPE_TUBE_A_X * K
  const xB = TX + PIPE_TUBE_B_X * K
  const yTube = TY + PIPE_TUBE_TOP * K
  tagC(ctx, xA, yTube - 15, `h₁ = ${formatHeadCm(h1)}`, {
    bg: 'rgba(255,255,255,0.97)', stroke: '#8FBAD4', color: '#0D4B6E', fs: 10, h: 21, padX: 10,
  })
  tagC(ctx, xB, yTube - 15, `h₂ = ${formatHeadCm(h2)}`, {
    bg: st.settled ? 'rgba(255,243,224,0.98)' : 'rgba(255,255,255,0.97)',
    stroke: st.settled ? '#F0A858' : '#8FBAD4', color: st.settled ? '#A84300' : '#0D4B6E', fs: 10, h: 21, padX: 10,
  })
  // 粗段 / 细段流速标签（粗段放到管下方，避开刻度尺）
  tagC(ctx, -180, 122, `粗段 v₁ = ${formatSpeed(ps.v1)}`, {
    bg: 'rgba(255,255,255,0.96)', stroke: '#BFD3E0', color: '#1B4F6E', fs: 9.6, h: 20, padX: 10,
  })
  tagC(ctx, xB, 54, `细段 v₂ = ${formatSpeed(ps.v2)}`, {
    bg: 'rgba(255,243,224,0.98)', stroke: '#F0A858', color: '#A84300', fs: 9.6, h: 20, padX: 10,
  })

  // 顶部头条
  txt(ctx, `第 ${idx + 1}/4 档 · 只改 v₁ = ${formatSpeed(ps.v1)} → v₂ = ${formatSpeed(ps.v2)}（v₂/v₁ = ${formatRatioNum(ps.k)} 不变）`, -94, -126, {
    color: '#263238', fs: 13.2, weight: 900, align: 'center',
  })
  txt(ctx, `细管 Ø${PIPE_D2_DEFAULT} mm 不变：A₁ = ${ps.a1Cm2.toFixed(2)} cm² → A₂ = ${ps.a2Cm2.toFixed(2)} cm²；截面小的地方流速大`, -94, -106, {
    color: '#607D8B', fs: 9.6, weight: 700, align: 'center',
  })

  /* ---------- 右侧数据面板 ---------- */
  const px = 178
  const py = -146
  const pw = 166
  const ph = 324
  card(ctx, px, py, pw, ph, { r: 12 })
  txt(ctx, '📊 测压管液柱（cm）', px + 12, py + 17, { color: '#263238', fs: 9.6, weight: 800 })

  const baseY = 46
  const S = 2.2 // px / cm
  const bx1 = 232
  const bx2 = 296
  const bw = 34
  // 网格与刻度
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(px + 26, baseY)
  ctx.lineTo(px + pw - 8, baseY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,190,197,0.45)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  for (let c = 10; c <= 50; c += 10) {
    const gy = baseY - c * S
    ctx.beginPath()
    ctx.moveTo(px + 18, gy)
    ctx.lineTo(px + pw - 8, gy)
    ctx.stroke()
    txt(ctx, String(c), px + 15, gy, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'right' })
  }
  ctx.restore()
  // 水面基准线 H = 55 cm
  const yH = baseY - PIPE_HEAD_CM * S
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.5)'
  ctx.lineWidth = 1
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.moveTo(px + 18, yH)
  ctx.lineTo(px + pw - 8, yH)
  ctx.stroke()
  ctx.restore()
  txt(ctx, 'H=55', px + 15, yH, { color: '#1565C0', fs: 6.8, weight: 800, align: 'right' })
  // 柱
  const bh1 = h1 * S
  const bh2 = h2 * S
  const g1 = ctx.createLinearGradient(0, baseY - bh1, 0, baseY)
  g1.addColorStop(0, '#90CAF9')
  g1.addColorStop(1, '#1976D2')
  rr(ctx, bx1 - bw / 2, baseY - bh1, bw, bh1, 3)
  ctx.fillStyle = g1
  ctx.fill()
  ctx.strokeStyle = '#1565C0'
  ctx.lineWidth = 1.2
  ctx.stroke()
  const g2 = ctx.createLinearGradient(0, baseY - bh2, 0, baseY)
  g2.addColorStop(0, '#FFCC80')
  g2.addColorStop(1, '#EF6C00')
  rr(ctx, bx2 - bw / 2, baseY - bh2, bw, bh2, 3)
  ctx.fillStyle = g2
  ctx.fill()
  ctx.strokeStyle = st.settled ? '#E65100' : '#FB8C00'
  ctx.lineWidth = st.settled ? 2 : 1.2
  ctx.stroke()
  // Δh 括号
  const xBr = (bx1 + bx2) / 2
  const yT1 = baseY - bh1
  const yT2 = baseY - bh2
  ctx.save()
  ctx.strokeStyle = '#C62828'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(bx1 + bw / 2 + 2, yT1)
  ctx.lineTo(xBr, yT1)
  ctx.moveTo(bx2 - bw / 2 - 2, yT2)
  ctx.lineTo(xBr, yT2)
  ctx.moveTo(xBr, yT1)
  ctx.lineTo(xBr, yT2)
  ctx.stroke()
  ctx.restore()
  // 数值
  txt(ctx, `h₁ = ${formatHeadCm(h1)}`, px + 12, 60, { color: '#1565C0', fs: 9.6, weight: 800 })
  txt(ctx, `h₂ = ${formatHeadCm(h2)}`, px + 12, 74, { color: '#E65100', fs: 9.6, weight: 800 })
  txt(ctx, `Δh = ${formatHeadCm(h1 - h2, 2)}`, px + pw - 10, 67, { color: '#C62828', fs: 10.4, weight: 900, align: 'right' })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px + 10, 86)
  ctx.lineTo(px + pw - 10, 86)
  ctx.stroke()
  txt(ctx, `Δp = p₁ − p₂ = ${formatPa(ps.p1Pa - ps.p2Pa)}`, px + 12, 102, { color: '#C62828', fs: 10.4, weight: 900 })
  txt(ctx, '= ½ρ(v₂² − v₁²) = ρgΔh', px + 12, 118, { color: '#546E7A', fs: 8.6, weight: 700, font: MONO })
  txt(ctx, `h = H − v²/(2g)：v 越大，h 越小`, px + 12, 136, { color: '#546E7A', fs: 8.4, weight: 700 })
  // h₂ 历史记录 chips
  txt(ctx, 'h₂ 记录（cm）', px + 12, 156, { color: '#90A4AE', fs: 8, weight: 800 })
  for (let i = 0; i < 4; i += 1) {
    const pi = pipeState({ v1: PIPE_STAGES[i], d2Mm: PIPE_D2_DEFAULT })
    const vis = i < idx || (i === idx && st.grow > 0.05)
    const cx = px + 8 + i * 38
    rr(ctx, cx, 165, 35, 17, 5)
    ctx.fillStyle = !vis ? '#F4F7FA' : i === idx ? '#FFF3E0' : '#E3F2FD'
    ctx.fill()
    ctx.strokeStyle = !vis ? '#E3EAF2' : i === idx ? '#FB8C00' : '#90CAF9'
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, vis ? pi.h2Cm.toFixed(1) : '—', cx + 17.5, 174, { color: !vis ? '#B0BEC5' : i === idx ? '#E65100' : '#1565C0', fs: 8.2, weight: 800, align: 'center', font: MONO })
  }
  }

/* ---------------- ③ 机翼升力 ---------------- */
function drawStep2(ctx, st, clock) {
  const idx = st.stage
  const v = WING_STAGES[idx]
  const ws = wingState({ v, alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT })
  const K = 0.78
  const TX = -70
  const TY = 6
  const kF = st.flow
  const liftNow = ws.liftN * kF
  const readingN = ws.weightN - liftNow
  const spin = clock * (3 + v * 2.4) * Math.max(0.05, kF)
  ctx.save()
  ctx.translate(TX, TY)
  ctx.scale(K, K)
  drawWingScene(ctx, ws, { parts: ALL_WING, flow: kF, t: clock, spin, showLabels: false, showFoot: false })
  ctx.restore()

  // 风机风速标签
  tagC(ctx, -196, -76, `风扇风速 v∞ = ${formatSpeed(ws.v, 1)}`, {
    bg: 'rgba(255,255,255,0.97)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 10, h: 21, padX: 10,
  })
  // 托盘示数 pill（桌面立面）
  tagC(ctx, 6, 168, `托盘测力计示数 N = ${formatForceN(readingN)}`, {
    bg: 'rgba(255,255,255,0.96)', stroke: '#B2DFDB', color: '#00695C', fs: 10, h: 21, padX: 10,
  })
  // 升力箭头（世界坐标）
  if (kF > 0.04) {
    const ax = -56
    const y0 = 18
    const len = (10 + 26 * Math.min(1, liftNow / 1.6)) * Math.min(1, kF * 1.3)
    const y1 = y0 - len
    ctx.save()
    ctx.globalAlpha = Math.min(1, kF * 1.5)
    ctx.strokeStyle = '#D32F2F'
    ctx.fillStyle = '#D32F2F'
    ctx.lineWidth = 3.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(ax, y0)
    ctx.lineTo(ax, y1 + 5)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(ax, y1 - 4)
    ctx.lineTo(ax - 6.4, y1 + 6)
    ctx.lineTo(ax + 6.4, y1 + 6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    tagC(ctx, 30, y1 + 2, `F升 = ${formatForceN(liftNow)}`, {
      bg: 'rgba(255,235,238,0.97)', stroke: '#E57373', color: '#B71C1C', fs: 9.8, h: 20, padX: 10,
    })
  }
  // 静态注释
  if (kF > 0.15) {
    ctx.save()
    ctx.globalAlpha = Math.min(1, (kF - 0.15) * 1.8)
    txt(ctx, '上方：流速大 → 压强小', 54, -34, { color: '#B3321F', fs: 10.6, weight: 900, align: 'center' })
    txt(ctx, '下方：流速小 → 压强大', 54, 116, { color: '#14508F', fs: 10.6, weight: 900, align: 'center' })
    ctx.restore()
  }

  /* ---------- 右侧数据面板 ---------- */
  const px = 178
  const py = -146
  const pw = 166
  const ph = 322
  card(ctx, px, py, pw, ph, { r: 12 })
  txt(ctx, '📊 升力 F（N）与风速 v∞', px + 12, py + 17, { color: '#263238', fs: 9.6, weight: 800 })
  txt(ctx, 'F = ½ρv∞²·S·C_L', px + pw / 2, py + 36, { color: '#6A1B9A', fs: 9.6, weight: 900, align: 'center', font: MONO })
  txt(ctx, `C_L = ${formatCl(ws.cl)}（α = ${WING_ALPHA_DEFAULT}°，上凸下平）`, px + pw / 2, py + 52, { color: '#78909C', fs: 8, weight: 700, align: 'center' })

  const baseY = 62
  const S = 72 // px / N
  const bx = [216, 264, 312]
  const bw = 30
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.2
  ctx.beginPath()
  ctx.moveTo(px + 26, baseY)
  ctx.lineTo(px + pw - 8, baseY)
  ctx.stroke()
  ctx.strokeStyle = 'rgba(176,190,197,0.45)'
  ctx.lineWidth = 0.8
  ctx.setLineDash([3, 3])
  for (const q of [0.5, 1.0, 1.5]) {
    const gy = baseY - q * S
    ctx.beginPath()
    ctx.moveTo(px + 18, gy)
    ctx.lineTo(px + pw - 8, gy)
    ctx.stroke()
    txt(ctx, q.toFixed(1), px + 15, gy, { color: '#90A4AE', fs: 7.4, weight: 700, align: 'right' })
  }
  ctx.restore()
  for (let i = 0; i < 3; i += 1) {
    const si = wingState({ v: WING_STAGES[i], alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT })
    const cx = bx[i]
    // 空槽位
    rr(ctx, cx - bw / 2, baseY - 1.5 * S, bw, 1.5 * S - 2, 4)
    ctx.fillStyle = 'rgba(244,247,250,0.9)'
    ctx.fill()
    if (i > idx) {
      txt(ctx, '—', cx, baseY - 1.5 * S + 14, { color: '#CFD8DC', fs: 11, weight: 800, align: 'center' })
    } else {
      const k = i < idx ? 1 : kF
      const fNow = si.liftN * k
      const bh = Math.max(0, fNow * S)
      if (bh > 1) {
        const g = ctx.createLinearGradient(0, baseY - bh, 0, baseY)
        g.addColorStop(0, i === idx ? '#FF8A65' : '#EF9A9A')
        g.addColorStop(1, i === idx ? '#D84315' : '#C62828')
        rr(ctx, cx - bw / 2, baseY - bh, bw, bh, 4)
        ctx.fillStyle = g
        ctx.fill()
        ctx.strokeStyle = i === idx ? '#BF360C' : '#B71C1C'
        ctx.lineWidth = i === idx ? 1.8 : 1
        ctx.stroke()
      }
      const visVal = i < idx || st.settled || kF > 0.6
      txt(ctx, visVal ? formatForceN(i < idx ? si.liftN : liftNow) : '…', cx, baseY - bh - 9, {
        color: i === idx ? '#C62828' : '#B71C1C', fs: 8.4, weight: 900, align: 'center', font: MONO,
      })
    }
    txt(ctx, `${WING_STAGES[i]} m/s`, cx, baseY + 11, { color: i === idx ? '#E65100' : '#78909C', fs: 8, weight: 800, align: 'center' })
  }
  // 记录提示（全部收进面板内：面板底 176）
  txt(ctx, `示数 N = G − F：`, px + 12, 94, { color: '#37474F', fs: 8.8, weight: 800 })
  txt(ctx, `2.50 − ${formatForceN(liftNow)} = ${formatForceN(readingN)}`, px + 12, 109, { color: '#00695C', fs: 10.4, weight: 900, font: MONO })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px + 10, 121)
  ctx.lineTo(px + pw - 10, 121)
  ctx.stroke()
  txt(ctx, '风速 ×2 → 升力 ×4', px + pw / 2, 137, { color: st.settled && idx >= 1 ? '#C62828' : '#B0BEC5', fs: 11, weight: 900, align: 'center' })
  txt(ctx, '（4→8 m/s：0.16 → 0.64 N）', px + pw / 2, 152, { color: st.settled && idx >= 1 ? '#6A4A12' : '#CFD8DC', fs: 8, weight: 700, align: 'center' })
  txt(ctx, `Δp = ½ρv∞²·C_L = ${formatPa(ws.deltaPPa)}`, px + pw / 2, 167, { color: '#6A1B9A', fs: 8.6, weight: 800, align: 'center', font: MONO })
}

/* ---------------- ④ 易错辨析 ---------------- */
function drawStep3(ctx, st, t) {
  void st
  const T_A = 2.3
  const T_B = 2.3
  const T_C0 = T_A + T_B // 4.6

  // —— 面板 A：倒置漏斗吹乒乓球 ——
  if (t < T_A + 0.4) {
    const fadeIn = clamp(t / 0.35)
    const fadeOut = clamp((T_A + 0.4 - t) / 0.35)
    ctx.save()
    ctx.globalAlpha = Math.min(fadeIn, fadeOut)
    card(ctx, -344, -150, 688, 330, { r: 12, fill: 'rgba(255,255,255,0.97)' })
    txt(ctx, 'A  倒置漏斗吹乒乓球：球会掉下来吗？', -328, -128, { color: '#263238', fs: 13.8, weight: 800 })
    drawFunnelBallSketch(ctx, -222, 30, 1.3, clamp((t - 0.3) / 0.5), t)
    txt(ctx, '细管口吹气', -222, 122, { color: '#78909C', fs: 9, weight: 700, align: 'center' })
    txt(ctx, '✓ 球不会掉下来！', -110, -96, { color: '#2E7D32', fs: 16.5, weight: 900 })
    txt(ctx, '• 气流从球四周高速流过', -110, -64, { color: '#37474F', fs: 11, weight: 700 })
    txt(ctx, '→ 球与漏斗壁之间：流速大、压强小', -110, -44, { color: '#B3321F', fs: 11, weight: 800 })
    txt(ctx, '• 球的下方（漏斗内）：流速小、压强大', -110, -16, { color: '#37474F', fs: 11, weight: 700 })
    txt(ctx, '→ 合力向上，托住乒乓球（球越靠近壁越稳）', -110, 4, { color: '#14508F', fs: 11, weight: 800 })
    rr(ctx, -110, 22, 420, 40, 8)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, '下方压强大 ↑   −   上方压强小 ↓   →   向上的压力差 ≈ 重力', -98, 42, { color: '#8A5A00', fs: 11.4, weight: 900 })
    txt(ctx, '是「压」不是「吸」：空气从四周把球往漏斗里压，而不是“气流吸住了球”。', -110, 82, { color: '#6A4A12', fs: 10.6, weight: 800 })
    txt(ctx, '易错：写“流速大的地方吸住了球” × ；应写“流速大的地方压强小，外侧压强大” ✓', -110, 112, { color: '#C62828', fs: 10.2, weight: 800 })
    txt(ctx, '（蓝色小箭头：上方压强小；红色大箭头：下方压强大托住球）', -110, 144, { color: '#90A4AE', fs: 8.8, weight: 700 })
    ctx.restore()
  }

  // —— 面板 B：站台安全线 / 两船并行 ——
  if (t >= T_A && t < T_C0 + 0.4) {
    const lt = t - T_A
    const fadeIn = clamp(lt / 0.35)
    const fadeOut = clamp((T_C0 + 0.4 - t) / 0.35)
    ctx.save()
    ctx.globalAlpha = Math.min(fadeIn, fadeOut)
    card(ctx, -344, -150, 688, 330, { r: 12, fill: 'rgba(255,255,255,0.97)' })
    txt(ctx, 'B  站台安全线：为什么必须站在黄线外？', -328, -128, { color: '#263238', fs: 13.8, weight: 800 })
    drawPlatformSketch(ctx, -230, 22, 1.06, lt)
    txt(ctx, '人对车：应站在黄色安全线外', -230, 136, { color: '#78909C', fs: 9, weight: 700, align: 'center' })
    txt(ctx, '✓ 列车驶过时，人与车之间：', -108, -96, { color: '#2E7D32', fs: 14.6, weight: 900 })
    txt(ctx, '空气流速大 → 压强小', -96, -72, { color: '#B3321F', fs: 12.4, weight: 900 })
    txt(ctx, '✓ 人的外侧（远离列车）：流速小、压强大', -108, -44, { color: '#37474F', fs: 11, weight: 700 })
    txt(ctx, '→ 外侧大气压把人推向列车（图中红箭头）', -108, -24, { color: '#14508F', fs: 11, weight: 800 })
    txt(ctx, '✓ 两船并排高速行驶也会向内“靠拢”：', -108, 4, { color: '#37474F', fs: 11, weight: 700 })
    txt(ctx, '两船之间水/气流速大、压强小，外侧压强大把它们推到一起', -108, 24, { color: '#14508F', fs: 10.8, weight: 800 })
    rr(ctx, -108, 40, 420, 38, 8)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    txt(ctx, '外侧压强大 → 推  →  中间流速大、压强小   同样：是「压」不是「吸」', -96, 59, { color: '#8A5A00', fs: 11, weight: 900 })
    txt(ctx, '安全规则：候车站在黄线外；船不能并排高速；人不能靠近高速列车。', -108, 96, { color: '#455A64', fs: 10.4, weight: 700 })
    txt(ctx, '喷雾器、足球“香蕉球”（弧线球）也是同一原理。', -108, 116, { color: '#455A64', fs: 10.4, weight: 700 })
    ctx.restore()
  }

  // —— 面板 C：误讲辨析 + 金句（4.6 s 起） ——
  if (t >= T_C0 - 0.1) {
    const lt = t - T_C0
    const p1 = clamp((lt + 0.1) / 0.45)
    const p2 = clamp((lt - 0.75) / 0.45)
    const p3 = clamp((lt - 1.4) / 0.45)
    // 误讲卡
    ctx.save()
    ctx.globalAlpha = p1
    card(ctx, -344, -146, 688, 132, { r: 12, fill: 'rgba(255,245,245,0.97)', stroke: '#FFCDD2', lw: 1.3 })
    txt(ctx, '❌ 常见误讲：「机翼上方路程长，所以流速大」', -328, -124, { color: '#C62828', fs: 13.4, weight: 900 })
    txt(ctx, '这是「等时到达」的简化模型，用来帮助记忆；它并不是升力的真正原因（真实机翼上方的流线并不一定更长）。', -328, -100, { color: '#455A64', fs: 10.4, weight: 700 })
    txt(ctx, '真实机理：机翼弯度 + 迎角使气流下偏（下洗）+ 环量 → 上方流速大、压强小，下方流速小、压强大 → 上下压强差产生升力。', -328, -78, { color: '#37474F', fs: 10.4, weight: 700 })
    txt(ctx, '初中只记结论就好：「流速大 → 压强小」＋「升力 = 上下表面的压力差」，不要写“空气吸住了机翼”。', -328, -54, { color: '#1565C0', fs: 10.8, weight: 800 })
    ctx.strokeStyle = '#FFCDD2'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.moveTo(-328, -36)
    ctx.lineTo(328, -36)
    ctx.stroke()
    txt(ctx, '✗ 流速大的地方“吸”物体     ✓ 流速大的地方压强小，外侧压强大把物体压过去', -328, -20, { color: '#6A4A12', fs: 10.8, weight: 800 })
    ctx.restore()
    // 三例归纳
    ctx.save()
    ctx.globalAlpha = p2
    card(ctx, -344, 0, 688, 86, { r: 12 })
    txt(ctx, '✓ 三个现象，同一个道理', -328, 18, { color: '#2E7D32', fs: 11.6, weight: 900 })
    txt(ctx, '① 倒置漏斗吹球：球下方流速小压强大 → 托住球        ② 安全线 / 两船：外侧压强大 → 把人、船推向中间', -328, 40, { color: '#37474F', fs: 10.4, weight: 700 })
    txt(ctx, '③ 机翼升力：上方流速大压强小、下方流速小压强大 → 上下压力差 → F = Δp·S（F ∝ v∞²）', -328, 62, { color: '#37474F', fs: 10.4, weight: 700 })
    ctx.restore()
    // 金句卡
    ctx.save()
    ctx.globalAlpha = p3
    card(ctx, -344, 98, 688, 84, { r: 12, fill: '#FFF8E1', stroke: '#FFD54F', lw: 1.5 })
    txt(ctx, '💡 金句：流体流速越大 → 压强越小', 0, 122, { color: '#8A5A00', fs: 15.6, weight: 900, align: 'center' })
    txt(ctx, '是「压」不是「吸」：升力 = 上下表面的压力差 · 压强大的一侧把物体压向流速大（压强小）的一侧', 0, 148, { color: '#6A4A12', fs: 11, weight: 800, align: 'center' })
    txt(ctx, '伯努利原理 · A₁v₁ = A₂v₂ · p₁ + ½ρv₁² = p₂ + ½ρv₂² · Δp = ½ρv² · F = Δp·S', 0, 168, { color: '#8D6E63', fs: 9.4, weight: 700, align: 'center', font: MONO })
    ctx.restore()
  }
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满画布（顶部双轻卡 + 底部深色结论条）      */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_FONT = '"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif'
const BC0 = { K: 0.8, TX: -68, TY: 16 }
const BC1 = { K: 0.76, TX: 2.3, TY: 178 - 182 * 0.76 }
const BC2 = { K: 1.03, TX: -3.1, TY: 177 - 182 * 1.03 }

function cleanTxt(ctx, s, x, y, { fs = 11.4, weight = 800, color = '#37474F', align = 'center', baseline = 'middle', font } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font || CLEAN_FONT}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.fillText(s, x, y)
  ctx.restore()
}

function cleanFitTxt(ctx, s, x, y, maxW, opts = {}) {
  let fs = opts.fs || 11.4
  const minFs = opts.minFs || 10.2
  const weight = opts.weight || 800
  const font = opts.font || CLEAN_FONT
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  while (fs > minFs && ctx.measureText(s).width > maxW) {
    fs -= 0.25
    ctx.font = `${weight} ${fs}px ${font}`
  }
  ctx.restore()
  cleanTxt(ctx, s, x, y, { ...opts, fs })
}

const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
}

function drawBernCleanTop(ctx, left, right, tone = 'info') {
  const t = CLEAN_TONE[tone] || CLEAN_TONE.info
  card(ctx, -314, -123, 354, 28, { r: 10, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
  cleanFitTxt(ctx, left, -302, -109, 330, { fs: 11.4, weight: 800, color: '#263238', align: 'left', minFs: 10.2 })
  card(ctx, 48, -123, 266, 28, { r: 10, fill: t.fill, stroke: t.stroke })
  cleanFitTxt(ctx, right, 181, -109, 244, { fs: 10.8, weight: 800, color: t.color, align: 'center', minFs: 10.0 })
}

function drawBernCleanSummary(ctx, text) {
  if (!text) return
  const maxW = 604
  let fs = 12.2
  ctx.save()
  ctx.font = `800 ${fs}px ${CLEAN_FONT}`
  let tw = ctx.measureText(text).width
  if (tw + 40 > maxW) {
    fs = Math.max(10.4, (12.2 * (maxW - 40)) / Math.max(1, tw))
    ctx.font = `800 ${fs}px ${CLEAN_FONT}`
    tw = ctx.measureText(text).width
  }
  const w = Math.min(maxW, tw + 40)
  rr(ctx, -w / 2, 198, w, 23.4, 11.7)
  ctx.fillStyle = 'rgba(38,50,56,0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, text, 0, 209.8, { fs, weight: 800, color: '#FFFFFF', align: 'center' })
  ctx.restore()
}

function drawBernCleanBg(ctx, cfg, benchNat = 182) {
  const { K, TX, TY } = cfg
  const bench = TY + benchNat * K
  const y0 = TY - 240 * K
  const bottom = TY + 240 * K
  ctx.save()
  const g = ctx.createLinearGradient(0, y0, 0, bench)
  g.addColorStop(0, '#EDF4FA')
  g.addColorStop(1, '#F8FBFD')
  ctx.fillStyle = g
  ctx.fillRect(-340, -150, 680, bench + 150)
  ctx.strokeStyle = 'rgba(180,200,214,0.18)'
  ctx.lineWidth = 1
  for (let nx = -300; nx <= 600; nx += 120) {
    const x = TX + nx * K
    if (x < -330 || x > 330) continue
    ctx.beginPath()
    ctx.moveTo(x, -150)
    ctx.lineTo(x, bench)
    ctx.stroke()
  }
  const tg = ctx.createLinearGradient(0, bench, 0, bench + 10 * K)
  tg.addColorStop(0, '#E6C591')
  tg.addColorStop(0.5, '#D2A870')
  tg.addColorStop(1, '#B98B52')
  ctx.fillStyle = tg
  ctx.fillRect(-340, bench, 680, 10 * K)
  ctx.fillStyle = 'rgba(255,255,255,0.32)'
  ctx.fillRect(-340, bench, 680, 1.8 * K)
  const fg = ctx.createLinearGradient(0, bench + 10 * K, 0, bottom)
  fg.addColorStop(0, '#AD7F49')
  fg.addColorStop(0.5, '#9A6D3A')
  fg.addColorStop(1, '#805A2B')
  ctx.fillStyle = fg
  ctx.fillRect(-340, bench + 10 * K, 680, Math.max(0, 235 - (bench + 10 * K)))
  ctx.strokeStyle = 'rgba(80,50,18,0.16)'
  ctx.lineWidth = 1
  for (let i = 0; i < 3; i += 1) {
    const y = bench + (22 + i * 16) * K
    ctx.beginPath()
    ctx.moveTo(-340, y)
    ctx.bezierCurveTo(TX - 120 * K, y + 2 * K, TX + 120 * K, y - 2 * K, 340, y + 1)
    ctx.stroke()
  }
  ctx.restore()
}

function withBernRig(ctx, cfg, fn) {
  ctx.save()
  ctx.translate(cfg.TX, cfg.TY)
  ctx.scale(cfg.K, cfg.K)
  fn()
  ctx.restore()
}

/* ---------------- ① 吹纸钩子：主问题卡 + 微压计读数卡 ---------------- */
function drawBernCleanStep0Cards(ctx, st, ps) {
  // 主卡：猜一猜 / 揭晓（放在两张纸与 U 形管之间的留白里，不压器材）
  card(ctx, -142, -84, 214, 252, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  if (!st.showAns) {
    cleanTxt(ctx, '🤔', -35, -52, { fs: 25 })
    cleanTxt(ctx, '纸会分开，还是靠拢？', -35, -18, { fs: 13.6, weight: 900, color: '#455A64' })
    rr(ctx, -130, 2, 86, 32, 8)
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    cleanTxt(ctx, 'A 分开', -87, 18.5, { fs: 11.6, weight: 800, color: '#607D8B' })
    rr(ctx, -36, 2, 86, 32, 8)
    ctx.fillStyle = '#F4F7FA'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    cleanTxt(ctx, 'B 靠拢', 7, 18.5, { fs: 11.6, weight: 800, color: '#607D8B' })
    cleanTxt(ctx, '先猜一猜，再点右侧「演示」→', -35, 54, { fs: 10.2, weight: 700, color: '#90A4AE' })
    rr(ctx, -124, 84, 178, 28, 9)
    ctx.fillStyle = '#F1F8FE'
    ctx.fill()
    ctx.strokeStyle = '#CFE3F5'
    ctx.lineWidth = 1
    ctx.stroke()
    cleanTxt(ctx, '两纸自然下垂 · 间距 4.0 cm', -35, 98.5, { fs: 10.6, weight: 800, color: '#1565C0' })
    rr(ctx, -124, 122, 178, 28, 9)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFE082'
    ctx.lineWidth = 1
    ctx.stroke()
    cleanTxt(ctx, '纸间吹气 · 风速 v = 10.0 m/s', -35, 136.5, { fs: 10.6, weight: 800, color: '#8A5A00' })
    cleanTxt(ctx, '只吹两纸中间，不要斜吹纸面', -35, 160, { fs: 10.0, weight: 700, color: '#90A4AE' })
  } else {
    ctx.save()
    ctx.globalAlpha = Math.max(0.15, st.reveal)
    cleanTxt(ctx, '纸靠拢了！', -35, -56, { fs: 18.5, weight: 900, color: '#E65100' })
    cleanTxt(ctx, '✓ B 靠拢（不是分开）', -35, -31, { fs: 11.4, weight: 800, color: '#2E7D32' })
    cleanTxt(ctx, '纸间：流速大 → 压强小', -35, -6, { fs: 11.4, weight: 900, color: '#B3321F' })
    cleanTxt(ctx, '外侧：流速小 → 压强大', -35, 14, { fs: 11.4, weight: 900, color: '#14508F' })
    cleanTxt(ctx, '外侧大气压把两纸压向中间', -35, 34, { fs: 10.4, weight: 800, color: '#37474F' })
    rr(ctx, -130, 48, 190, 78, 8)
    ctx.fillStyle = '#FFF8E1'
    ctx.fill()
    ctx.strokeStyle = '#FFD54F'
    ctx.lineWidth = 1.2
    ctx.stroke()
    cleanTxt(ctx, 'Δp = ½ρv²', -35, 61, { fs: 13.2, weight: 900, color: '#8A5A00', font: MONO })
    cleanTxt(ctx, '= 0.5×1.225×10² = 61.25 Pa', -35, 78, { fs: 10.4, weight: 800, color: '#6A4A12', font: MONO })
    cleanTxt(ctx, 'F = Δp·S ≈ 1.23 N', -35, 95, { fs: 11.0, weight: 900, color: '#6A4A12', font: MONO })
    cleanTxt(ctx, '（单张纸 S = 0.02 m²）', -35, 112, { fs: 9.8, weight: 700, color: '#8D6E63' })
    cleanTxt(ctx, '纸间气压 p内 = 101.26 kPa', -35, 144, { fs: 10.8, weight: 800, color: '#6A1B9A' })
    cleanTxt(ctx, '低于外侧大气压 p₀ = 101.33 kPa', -35, 160, { fs: 9.8, weight: 700, color: '#78909C' })
    ctx.restore()
  }

  // 右上读数卡：U 形微压计（液柱差放大 4× 示意）
  const k = clamp(st.blow)
  const dpNow = ps.deltaPPa * k
  const dhNow = ps.deltaHMm * k
  const pInNow = ps.pOutPa - dpNow
  card(ctx, 120, -84, 194, 174, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanFitTxt(ctx, '📟 U 形微压计（液柱差放大 4×）', 217, -66, 178, { fs: 10.2, weight: 800, color: '#263238' })
  cleanTxt(ctx, '纸间压强降低 Δp', 132, -44, { fs: 10.0, weight: 800, color: '#78909C', align: 'left' })
  cleanTxt(ctx, `${dpNow.toFixed(2)} Pa`, 217, -23, { fs: 19.5, weight: 900, color: '#C62828', font: MONO })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(132, -8)
  ctx.lineTo(302, -8)
  ctx.stroke()
  cleanTxt(ctx, '液柱差 Δh（实际）', 132, 7, { fs: 10.0, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, `${dhNow.toFixed(1)} mm`, 302, 7, { fs: 11.4, weight: 900, color: '#E65100', align: 'right', font: MONO })
  cleanTxt(ctx, '纸间气压 p内', 132, 26, { fs: 10.0, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, formatKpa1(pInNow), 302, 26, { fs: 11.4, weight: 900, color: '#6A1B9A', align: 'right', font: MONO })
  rr(ctx, 130, 40, 174, 38, 8)
  ctx.fillStyle = '#FFF8E1'
  ctx.fill()
  ctx.strokeStyle = '#FFD54F'
  ctx.lineWidth = 1
  ctx.stroke()
  cleanTxt(ctx, 'Δp = ½ρv²（ρ空气 = 1.225）', 217, 51, { fs: 9.8, weight: 800, color: '#8A5A00' })
  cleanTxt(ctx, '液柱差 Δh 放大 4× 仅示意', 217, 67, { fs: 9.6, weight: 700, color: '#6A4A12' })
}

function drawBernCleanStep0(ctx, st, clock) {
  const ps = paperState({ v: PAPER_V_DEFAULT })
  drawBernCleanBg(ctx, BC0, 196)
  withBernRig(ctx, BC0, () => {
    drawPaperScene(ctx, ps, { parts: ALL_PAPER, blow: st.blow, t: clock, showLabels: false, showFoot: false })
  })
  drawBernCleanStep0Cards(ctx, st, ps)
}

/* ---------------- ② 变截面管道：满幅器材 + 内嵌读数面板 ---------------- */
function drawBernCleanStep1(ctx, st, clock) {
  const idx = st.stage ?? 0
  const v1 = PIPE_STAGES[idx]
  const ps = pipeState({ v1, d2Mm: PIPE_D2_DEFAULT })
  const K = BC1.K
  const TX = BC1.TX
  drawBernCleanBg(ctx, BC1, 182)
  withBernRig(ctx, BC1, () => {
    drawPipeScene(ctx, ps, { parts: ALL_PIPE, flow: st.flow, grow: st.grow, t: clock, showLabels: false, showFoot: false })
  })

  const idle = !(st.flow > 0.001)
  const h1Now = PIPE_HEAD_CM + (ps.h1Cm - PIPE_HEAD_CM) * st.grow
  const h2Now = PIPE_HEAD_CM + (ps.h2Cm - PIPE_HEAD_CM) * st.grow
  const dhNow = h1Now - h2Now
  const dpNow = ps.deltaPPa * st.grow
  const xA = TX + PIPE_TUBE_A_X * K
  const xB = TX + PIPE_TUBE_B_X * K
  const yTag = -80
  tagC(ctx, xA, yTag, `h₁ = ${formatHeadCm(h1Now)}`, {
    bg: 'rgba(255,255,255,0.97)', stroke: '#8FBAD4', color: '#0D4B6E', fs: 10.6, h: 22, padX: 10,
  })
  tagC(ctx, xB, yTag, `h₂ = ${formatHeadCm(h2Now)}`, {
    bg: st.settled ? 'rgba(255,243,224,0.98)' : 'rgba(255,255,255,0.97)',
    stroke: st.settled ? '#F0A858' : '#8FBAD4', color: st.settled ? '#A84300' : '#0D4B6E', fs: 10.6, h: 22, padX: 10,
  })
  tagC(ctx, -152, 150, `粗段 v₁ = ${formatSpeed(ps.v1)}`, {
    bg: 'rgba(255,255,255,0.96)', stroke: '#BFD3E0', color: '#1B4F6E', fs: 10.2, h: 22, padX: 10,
  })
  tagC(ctx, 62, 150, `细段 v₂ = ${formatSpeed(ps.v2)}`, {
    bg: 'rgba(255,243,224,0.98)', stroke: '#F0A858', color: '#A84300', fs: 10.2, h: 22, padX: 10,
  })

  // 读数面板：放在管道上方右侧留白（不遮挡 U 形管/水箱/烧杯）
  const px = 48
  const py = -60
  const pw = 262
  const ph = 162
  card(ctx, px, py, pw, ph, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt(ctx, '📊 测压管液柱（cm）', px + 14, py + 15, { fs: 10.4, weight: 800, color: '#263238', align: 'left' })
  cleanTxt(ctx, idle ? '未通水' : st.settled ? `第 ${idx + 1}/4 档稳定` : '通水中…', px + pw - 14, py + 15, {
    fs: 10.0, weight: 800, color: idle ? '#78909C' : st.settled ? '#E65100' : '#1565C0', align: 'right',
  })
  const cols = [
    { cx: 92, label: 'h₁ 粗段', value: formatHeadCm(h1Now), color: '#1565C0' },
    { cx: 177, label: 'h₂ 细段', value: formatHeadCm(h2Now), color: '#E65100' },
    { cx: 267, label: 'Δh = h₁ − h₂', value: formatHeadCm(dhNow, 1), color: '#C62828' },
  ]
  cols.forEach((c) => {
    cleanTxt(ctx, c.label, c.cx, py + 35, { fs: 9.6, weight: 700, color: '#78909C' })
    cleanTxt(ctx, c.value, c.cx, py + 55, { fs: 14.8, weight: 900, color: c.color, font: MONO })
  })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(px + 12, py + 70)
  ctx.lineTo(px + pw - 12, py + 70)
  ctx.stroke()
  cleanTxt(ctx, `Δp = ${formatPa(dpNow)}`, px + 14, py + 85, { fs: 12.8, weight: 900, color: '#C62828', align: 'left' })
  cleanTxt(ctx, '= ½ρ(v₂² − v₁²)', px + pw - 14, py + 85, { fs: 10.0, weight: 800, color: '#6A1B9A', align: 'right' })
  cleanTxt(ctx, 'h = H − v²/(2g)：v 越大，h 越小', px + 14, py + 102, { fs: 9.8, weight: 700, color: '#546E7A', align: 'left' })
  cleanTxt(ctx, 'h₂ 记录（cm）', px + 14, py + 121, { fs: 9.4, weight: 800, color: '#78909C', align: 'left' })
  for (let i = 0; i < 4; i += 1) {
    const pi = pipeState({ v1: PIPE_STAGES[i], d2Mm: PIPE_D2_DEFAULT })
    const vis = i < idx || (i === idx && st.grow > 0.05)
    const cx = px + 12 + i * 60
    rr(ctx, cx, py + 131, 55, 21, 6)
    ctx.fillStyle = !vis ? '#F4F7FA' : i === idx ? '#FFF3E0' : '#E3F2FD'
    ctx.fill()
    ctx.strokeStyle = !vis ? '#E3EAF2' : i === idx ? '#FB8C00' : '#90CAF9'
    ctx.lineWidth = 1
    ctx.stroke()
    cleanTxt(ctx, vis ? pi.h2Cm.toFixed(1) : '—', cx + 27.5, py + 142, {
      fs: 10.4, weight: 800, align: 'center', color: !vis ? '#B0BEC5' : i === idx ? '#E65100' : '#1565C0', font: MONO,
    })
  }
}

/* ---------------- ③ 机翼升力：满幅器材 + 顶部读数卡 ---------------- */
function drawBernCleanStep2ReadCard(ctx, st, ws, liftNow, readingN) {
  const x = 96
  const y = -90
  const w = 218
  const h = 80
  card(ctx, x, y, w, h, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: st.settled ? '#F0A858' : '#DDE5ED', lw: st.settled ? 1.5 : 1 })
  const cells = [
    { cx: 135, label: '风速 v∞', value: formatSpeed(ws.v, 1), color: '#1565C0' },
    { cx: 205, label: '升力 F', value: formatForceN(liftNow), color: '#C62828' },
    { cx: 275, label: '示数 N', value: formatForceN(readingN), color: '#00695C' },
  ]
  cells.forEach((c) => {
    cleanTxt(ctx, c.label, c.cx, y + 14, { fs: 9.6, weight: 700, color: '#78909C' })
    cleanTxt(ctx, c.value, c.cx, y + 33, { fs: 12.6, weight: 900, color: c.color, font: MONO })
  })
  ctx.strokeStyle = '#EEF2F6'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x + 12, y + 45)
  ctx.lineTo(x + w - 12, y + 45)
  ctx.stroke()
  cleanTxt(ctx, `F = ½ρv∞²·S·C_L（C_L = ${formatCl(ws.cl)}）`, x + w / 2, y + 56, { fs: 9.8, weight: 800, color: '#6A1B9A' })
  cleanTxt(ctx, '上流速大→压强小 · 下流速小→压强大', x + w / 2, y + 70, { fs: 9.4, weight: 800, color: '#37474F' })
}

function drawBernCleanStep2(ctx, st, clock) {
  const idx = st.stage ?? 0
  const v = WING_STAGES[idx]
  const ws = wingState({ v, alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT })
  const kF = st.flow
  const liftNow = ws.liftN * kF
  const readingN = ws.weightN - liftNow
  const spin = clock * (3 + v * 2.4) * Math.max(0.05, kF)
  drawBernCleanBg(ctx, BC2, 182)
  withBernRig(ctx, BC2, () => {
    drawWingScene(ctx, ws, { parts: ALL_WING, flow: kF, t: clock, spin, showLabels: false, showFoot: false })
  })

  const fanX = BC2.TX - 238 * BC2.K
  tagC(ctx, Math.max(-238, fanX), -44, `风扇风速 v∞ = ${formatSpeed(ws.v, 1)}`, {
    bg: 'rgba(255,255,255,0.97)', stroke: '#BFD3E0', color: '#0D4B6E', fs: 10.2, h: 22, padX: 10,
  })
  if (kF > 0.04) {
    const ax = 12
    const y0 = 6
    const len = (16 + 30 * Math.min(1, liftNow / 1.5)) * Math.min(1, kF * 1.3)
    const y1 = y0 - len
    ctx.save()
    ctx.globalAlpha = Math.min(1, kF * 1.5)
    ctx.strokeStyle = '#D32F2F'
    ctx.fillStyle = '#D32F2F'
    ctx.lineWidth = 3.4
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(ax, y0)
    ctx.lineTo(ax, y1 + 5)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(ax, y1 - 4)
    ctx.lineTo(ax - 6.4, y1 + 6)
    ctx.lineTo(ax + 6.4, y1 + 6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
    tagC(ctx, -48, y1 + 1, `F升 = ${formatForceN(liftNow)}`, {
      bg: 'rgba(255,235,238,0.97)', stroke: '#E57373', color: '#B71C1C', fs: 10.2, h: 22, padX: 10,
    })
  }
  drawBernCleanStep2ReadCard(ctx, st, ws, liftNow, readingN)
}

/* ---------------- ④ 易错辨析：三张并排卡片 + 金句条 ---------------- */
const BERN_CLEAN_ERR = [
  { title: '✗ A 倒置漏斗吹球', lines: ['球下方：流速小、压强大', '向上的压力差托住球'], pill: '是「压」不是「吸」' },
  { title: '✗ B 站台安全线 / 两船', lines: ['人与车之间：流速大、压强小', '外侧压强大 → 推人向车'], pill: '候车站在黄线外' },
  { title: '✗ C 误讲「路程长→流速大」', lines: ['“上方路程长所以流速大”不严谨', '真实：上下压强差产生升力'], pill: '不要写“空气吸住机翼”' },
]

function drawBernCleanWingErrSketch(ctx, cx, cy) {
  ctx.save()
  ctx.translate(cx, cy)
  // 机翼剖面：上凸下平
  ctx.beginPath()
  ctx.moveTo(-38, 4)
  ctx.quadraticCurveTo(-12, -22, 38, 1)
  ctx.lineTo(38, 6)
  ctx.lineTo(-38, 6)
  ctx.closePath()
  ctx.fillStyle = '#DCEBF6'
  ctx.fill()
  ctx.strokeStyle = '#5C7C93'
  ctx.lineWidth = 1.8
  ctx.stroke()
  // 上下气流线
  ctx.strokeStyle = '#2B7CC4'
  ctx.lineWidth = 1.8
  ctx.lineCap = 'round'
  for (let i = 0; i < 3; i += 1) {
    const yy = -11 + i * 4.6
    ctx.beginPath()
    ctx.moveTo(-52, yy + 4)
    ctx.quadraticCurveTo(0, yy - 10, 52, yy + 2)
    ctx.stroke()
  }
  for (let i = 0; i < 2; i += 1) {
    const yy = 16 + i * 7
    ctx.beginPath()
    ctx.moveTo(-52, yy)
    ctx.lineTo(52, yy)
    ctx.stroke()
  }
  // 红色叉：误讲不严谨
  ctx.strokeStyle = '#D32F2F'
  ctx.lineWidth = 3.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(42, -27)
  ctx.lineTo(55, -14)
  ctx.moveTo(55, -27)
  ctx.lineTo(42, -14)
  ctx.stroke()
  ctx.restore()
}

function drawBernCleanStep3(ctx, t, clock) {
  drawBernCleanBg(ctx, BC0, 196)
  const active = t > 0.02 && t < 6.1
    ? (t >= 3.9 ? 2 : t >= 1.9 ? 1 : 0)
    : -1
  const W = 202
  BERN_CLEAN_ERR.forEach((c, i) => {
    const x = -310 + i * 209
    const isOn = active === i
    card(ctx, x, -88, W, 204, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: isOn ? '#FB8C00' : '#E3EAF2', lw: isOn ? 2.2 : 1.3 })
    rr(ctx, x + 9, -80, W - 18, 25, 8)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    cleanFitTxt(ctx, c.title, x + W / 2, -67.2, W - 24, { fs: 11.2, weight: 900, color: '#B71C1C' })
    if (i === 0) {
      drawFunnelBallSketch(ctx, x + W / 2, -17, 0.82, 1, clock)
    } else if (i === 1) {
      drawPlatformSketch(ctx, x + W / 2, -16, 0.76, clock)
    } else {
      drawBernCleanWingErrSketch(ctx, x + W / 2, -16)
    }
    c.lines.forEach((ln, k) => {
      cleanFitTxt(ctx, ln, x + W / 2, 58 + k * 19, W - 22, { fs: 10.2, weight: 700, color: '#37474F', minFs: 9.6 })
    })
    rr(ctx, x + 12, 90, W - 24, 24, 12)
    ctx.fillStyle = '#FFEBEE'
    ctx.fill()
    ctx.strokeStyle = '#EF9A9A'
    ctx.lineWidth = 1.1
    ctx.stroke()
    cleanFitTxt(ctx, c.pill, x + W / 2, 102.2, W - 36, { fs: 10.4, weight: 900, color: '#B71C1C', minFs: 9.8 })
  })
  card(ctx, -311, 128, 622, 52, { r: 10, fill: '#FFF8E1', stroke: '#FFD54F', lw: 1.4 })
  cleanFitTxt(ctx, '💡 金句：流体流速越大 → 压强越小（是「压」不是「吸」）', 0, 146, 596, { fs: 13.2, weight: 900, color: '#8A5A00' })
  cleanFitTxt(ctx, '升力 = 上下表面的压力差 · A₁v₁ = A₂v₂ · p₁ + ½ρv₁² = p₂ + ½ρv₂² · Δp = ½ρv²', 0, 166, 596, { fs: 9.8, weight: 800, color: '#6A4A12', minFs: 9.0 })
}

function drawBernCleanScene(ctx, st, step, clock) {
  if (step === 0) {
    drawBernCleanStep0(ctx, st, clock)
    drawBernCleanTop(ctx, '① 吹纸钩子：纸会分开，还是靠拢？', !st.showAns ? '先猜一猜：A 分开 / B 靠拢' : '纸靠拢了！Δp = ½ρv² = 61.25 Pa', st.showAns ? 'warn' : 'info')
    drawBernCleanSummary(ctx, '吹气 → 纸间流速大、压强小；外侧压强大 → 两纸靠拢（Δp = ½ρv²）')
  } else if (step === 1) {
    drawBernCleanStep1(ctx, st, clock)
    const idx = st.stage ?? 0
    const ps = pipeState({ v1: PIPE_STAGES[idx], d2Mm: PIPE_D2_DEFAULT })
    drawBernCleanTop(ctx, '② 变截面管道：只改粗段流速 v₁，看 h₂ 怎么变', `第 ${idx + 1}/4 档 · v₂ = 4v₁ = ${formatSpeed(ps.v2)}`, 'info')
    drawBernCleanSummary(ctx, 'A₁v₁ = A₂v₂：截面小处流速大；流速大处压强小（测压管液柱 h = p/ρg 更矮）')
  } else if (step === 2) {
    drawBernCleanStep2(ctx, st, clock)
    const idx = st.stage ?? 0
    const ws = wingState({ v: WING_STAGES[idx], alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT })
    drawBernCleanTop(ctx, '③ 机翼升力：只改风速 v∞，看升力 F 和示数 N', `第 ${idx + 1}/3 档 · v∞ = ${formatSpeed(ws.v, 1)}`, 'info')
    drawBernCleanSummary(ctx, 'F = ½ρv∞²·S·C_L：风速 ×2 → 升力 ×4（F ∝ v∞²）；托盘示数 N = G − F')
  } else {
    drawBernCleanStep3(ctx, st.t || 0, clock)
    drawBernCleanTop(ctx, '④ 易错辨析：三个常考易错点', '理想模型：是「压」不是「吸」', 'warn')
    drawBernCleanSummary(ctx, '易错：漏斗球不落 · 站台线外 · 机翼升力，都是压强大的一侧把物体压向流速大的一侧')
  }
}

function drawScene(ctx, st, step, clock, clean = false) {
  if (clean) {
    drawBernCleanScene(ctx, st, step, clock)
    return
  }
  // 先画各步场景（rig 内 drawLabWall 为不透明全幅墙面），再画顶栏与底栏，避免墙面盖住 chips 行
  let foot = ''
  if (step === 0) {
    drawStep0(ctx, st, clock)
    foot = '吹气 → 纸间流速大、压强小；外侧压强大 → 两纸靠拢（Δp = ½ρv²）'
  } else if (step === 1) {
    drawStep1(ctx, st, clock)
    foot = 'A₁v₁ = A₂v₂：截面小处流速大；流速大处压强小（测压管液柱 h = p/ρg 更矮）'
  } else if (step === 2) {
    drawStep2(ctx, st, clock)
    foot = 'F = ½ρv∞²·S·C_L：风速 ×2 → 升力 ×4（F ∝ v∞²）；托盘示数 N = G − F'
  } else {
    drawStep3(ctx, st, st.t || 0)
    foot = '流体流速越大 → 压强越小 · 是“压”不是“吸” · 伯努利原理'
  }
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  drawBottom(ctx, foot, 'good')
}

/* ================================================================== */
export default function BernoulliPrincipleScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)
  const cleanRef = useRef(cleanLandscape)
  cleanRef.current = cleanLandscape

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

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
      const k = (cleanRef.current ? width / CLEAN_VIEW_W : Math.min(width / DESIGN_W, height / DESIGN_H)) || 1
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
      if (cleanRef.current) ctx.translate(R.W / 2, -CLEAN_TOP)
      else ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, { ...st, t: s.t }, s.step, now / 1000, cleanRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${st.done ? 1 : 0}|${st.stage != null ? st.stage : ''}|${st.settled ? 1 : 0}|${st.showAns ? 1 : 0}|${s.run ? Math.floor(s.t * 24) : 0}`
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
    '▶ 演示：往两张纸中间吹气',
    '▶ 演示：只改 v₁ = 0.20 → 0.50 m/s',
    '▶ 演示：只改风速 v∞ = 4 → 12 m/s',
    '▶ 演示：三个易错点 + 结论金句',
  ]
  const PRIMARY_RUN = [
    '正在演示：纸靠拢了…',
    '正在演示：4 档流速看液柱…',
    '正在演示：3 档风速看升力…',
    '正在演示：易错点辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：往纸间吹气',
    '▶ 演示：4 档流速看液柱',
    '▶ 演示：3 档风速看升力',
    '▶ 演示：三个易错点',
  ]
  const CLEAN_RUN = [
    '正在演示：纸靠拢…',
    '正在演示：4 档液柱…',
    '正在演示：3 档升力…',
    '正在演示：易错辨析…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  const ps0 = paperState({ v: PAPER_V_DEFAULT })
  const ps1 = pipeState({ v1: PIPE_STAGES[st.stage ?? 0], d2Mm: PIPE_D2_DEFAULT })
  const ws2 = wingState({ v: WING_STAGES[st.stage ?? 0], alphaDeg: WING_ALPHA_DEFAULT, typeId: WING_TYPE_DEFAULT })

  const liveItems = compact
    ? (step === 0
      ? [
        ['纸间风速', formatSpeed(PAPER_V_DEFAULT, 1), C_BLUE],
        ['纸间 Δp', st.showAns ? `${ps0.deltaPPa.toFixed(2)} Pa` : '—', C_RED],
        ['现象', st.showAns ? '靠拢' : '—', C_ORANGE],
      ]
      : step === 1
        ? [
          ['v₁', formatSpeed(ps1.v1), C_BLUE],
          ['v₂ = 4v₁', formatSpeed(ps1.v2), C_ORANGE],
          ['h₂', st.settled ? formatHeadCm(ps1.h2Cm) : '—', C_RED],
        ]
        : step === 2
          ? [
            ['v∞', formatSpeed(ws2.v, 1), C_BLUE],
            ['升力 F', st.settled ? formatForceN(ws2.liftN) : '—', C_RED],
            ['示数 N', st.settled ? formatForceN(ws2.scaleN) : '—', C_TEAL],
          ]
          : [
            ['漏斗球', '不掉', C_BLUE],
            ['安全线', '站线外', C_ORANGE],
            ['本质', '流速大压强小', C_GREEN],
          ])
    : (step === 0
      ? [
        ['两纸间距', '4.0 cm · 风速 10 m/s', C_BLUE],
        ['纸间 Δp = ½ρv²', st.showAns ? `${ps0.deltaPPa.toFixed(2)} Pa（p内 ${formatKpa1(ps0.pInPa)}）` : '—', C_RED],
        ['现象', st.showAns ? '靠拢（外侧压强大）' : '—', C_ORANGE],
      ]
      : step === 1
        ? [
          ['粗段流速 v₁', formatSpeed(ps1.v1), C_BLUE],
          ['细段流速 v₂ = 4v₁', formatSpeed(ps1.v2), C_ORANGE],
          ['细段液柱 h₂', st.settled ? `${formatHeadCm(ps1.h2Cm)}（Δp ${formatPa(ps1.deltaPPa)}）` : '—', C_RED],
        ]
        : step === 2
          ? [
            ['风速 v∞', formatSpeed(ws2.v, 1), C_BLUE],
            ['升力 F = ½ρv∞²·S·C_L', st.settled ? formatForceN(ws2.liftN) : '—', C_RED],
            ['托盘示数 N = G − F', st.settled ? formatForceN(ws2.scaleN) : '—', C_TEAL],
          ]
          : [
            ['倒置漏斗', '球不落：下方压强大', C_BLUE],
            ['站台 / 两船', '外侧压强大推向内侧', C_ORANGE],
            ['本质', '流速大 → 压强小（压不是吸）', C_GREEN],
          ])

  const kFnow = st.flow ?? 0
  const liftNow = ws2.liftN * kFnow
  const readNow2 = ws2.weightN - liftNow
  const liveItemsClean = step === 0
    ? [
      ['纸间风速', formatSpeed(PAPER_V_DEFAULT, 1), C_BLUE],
      ['纸间 Δp', st.showAns ? `${ps0.deltaPPa.toFixed(2)} Pa` : '—', C_RED],
      ['现象', st.showAns ? '靠拢' : '—', C_ORANGE],
      ['单张压力差', st.showAns ? '≈ 1.23 N' : '—', C_TEAL],
    ]
    : step === 1
      ? [
        ['v₁ 粗段', formatSpeed(ps1.v1), C_BLUE],
        ['v₂ 细段', formatSpeed(ps1.v2), C_ORANGE],
        ['h₂ 液柱', st.settled ? formatHeadCm(ps1.h2Cm) : '—', C_RED],
        ['Δp', st.settled ? formatPa(ps1.deltaPPa) : '—', '#6A1B9A'],
      ]
      : step === 2
        ? [
          ['风速 v∞', formatSpeed(ws2.v, 1), C_BLUE],
          ['升力 F', formatForceN(liftNow), C_RED],
          ['示数 N', formatForceN(readNow2), C_TEAL],
          ['规律', 'F ∝ v∞²', C_GREEN],
        ]
        : [
          ['漏斗球', '不掉', C_BLUE],
          ['安全线', '站线外', C_ORANGE],
          ['本质', '流速大压强小', C_GREEN],
          ['关键', '是压不是吸', C_RED],
        ]

  const footNote = compact
    ? '口径：理想液体（g=10，ρ水=1000，H=55 cm）· ρ空气=1.225 kg/m³ · 理想薄翼 C_L=2π·sin(α+α₀) · 射流 Δp=½ρv²（U 形管液柱差放大 4× 示意）'
    : '口径：理想液体不可压缩、不计损失，g = 10 N/kg，ρ水 = 1000 kg/m³，H = 55 cm 恒定（h = H − v²/2g）· 气体按低速不可压缩处理，ρ空气 = 1.225 kg/m³ · 理想薄翼 C_L = 2π·sin(α + α₀)（上凸下平 α₀ = 2°，对称翼 α₀ = 0°，失速前）· 射流 Δp = ½ρv²（U 形管液柱差放大 4× 仅示意）'
  const title = '流体压强与流速'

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
        <NbBernoulliLab key={labKey} />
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
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollCompact : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadCompact : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{cleanLandscape ? '🧪 流体压强与流速' : compact ? '流体压强与流速' : '🧪 流体压强与流速（伯努利原理）'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '吹纸 · 变截面管 · 机翼升力' : '吹纸钩子 + 变截面管道 + 机翼升力 + 易错辨析 · 控制变量法'}</div>}
              </div>
              <span style={styles.badge}>八年级</span>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowCompact } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button
                    key={item.short}
                    type="button"
                    data-step={i}
                    style={i === step
                      ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) }
                      : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }}
                    onClick={() => chooseStep(i)}
                  >
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean4 : null) }}>
              {(cleanLandscape ? liveItemsClean : liveItems).map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 10 : 11.5, whiteSpace: cleanLandscape ? 'nowrap' : compact ? 'nowrap' : 'normal' }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null), marginTop: 8 }}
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
            </div>
          )}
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
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0 },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideScrollCompact: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelHeadCompact: { marginBottom: 6 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepRowCompact: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 8 },
  stepBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, overflow: 'hidden' },
  stepOnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 32, overflow: 'hidden' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveCardClean4: { gridTemplateColumns: '1fr 1fr', gap: 4, padding: '7px 7px' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  primaryClean: { padding: '8px 6px', fontSize: 11.5, lineHeight: '1.3', boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}