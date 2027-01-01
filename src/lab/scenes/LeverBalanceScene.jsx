/**
 * LeverBalanceScene.jsx — 探究杠杆平衡条件（力学第 11 项 · 九年级）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示
 *     ① 调水平·读力臂（左端下沉→平衡螺母向右调→水平平衡→左 2 格 2 个、右 1 格 4 个→读力臂 F₁l₁=F₂l₂=10）
 *     ② 四组钩码数据（0.5×20=1.0×10=10；1.0×15=1.5×10=15；0.5×15=1.5×5=7.5；1.0×20=2.0×10=20）
 *     ③ 测力计斜拉（左侧 4 个@3 格 F₁l₁=30；右侧第 3 格竖直 2.00 N → 30° 2.31 N → 45° 2.83 N → 60° 4.00 N）
 *     ④ 易错辨析（力臂是垂线段 / 各加 1 个钩码 / 多次实验的目的）
 *     · 对标抖音同知识点实验视频（探究杠杆的平衡条件 910 赞；测力计斜拉 73 赞；自制教具 力臂 637 赞）：先出钩子问题 → 演示 → 读数 → 结论
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbLeverBalanceLab（写实实验台：4 件装配 + 钩码/测力计斜拉 + 松手观察 + 记录 + 结论闸门）
 * 口径全部来自 leverModel.js；画法来自 leverRig.js（与 Tab2 共用同一套 NB 同款器材，设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbLeverBalanceLab from './NbLeverBalanceLab'
import { leverState, scaleState } from './leverModel'
import { drawLeverScene, C_RED, C_BLUE, C_TEAL, C_ORANGE, C_GREEN, C_PURPLE, FONT, MONO } from './leverRig'
import { card, txt, rr } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480

/* Tab1 画布：把 720×480 的杠杆场景缩放/平移到左侧，右侧 310 px 放读数/表格面板 */
const SCENE_K = 0.76
const SCENE_TX = -150
const SCENE_TY = 30

/* 步骤② 四组平衡数据（左 = 动力 F1，右 = 阻力 F2） */
const TRIALS = [
  { n1: 1, k1: 4, n2: 2, k2: 2 },
  { n1: 2, k1: 3, n2: 3, k2: 2 },
  { n1: 1, k1: 3, n2: 3, k2: 1 },
  { n1: 2, k1: 4, n2: 4, k2: 2 },
]
const S1_SD = 2.6
const S1_SETTLE = 0.8

/* 步骤③ 斜拉快照（α、l'=l·cosα、F=M1/l'、F·l'；t = 该行点亮时刻） */
const SNAP = [
  { a: 0, l2: 15.0, F: 2.00, M: 30.0, t: 1.4 },
  { a: 30, l2: 13.0, F: 2.31, M: 30.0, t: 3.8 },
  { a: 45, l2: 10.6, F: 2.83, M: 30.0, t: 4.33 },
  { a: 60, l2: 7.5, F: 4.00, M: 30.0, t: 5.6 },
]
const S2_T0 = 2.0
const S2_T1 = 5.6
const S3_SD = 2.3

const DUR = [6.2, TRIALS.length * S1_SD, 7.4, 3 * S3_SD]

/* 模块级派生（与模型同口径，避免手写数字与公式漂移） */
const S0_BOTH = leverState({ n1: 2, k1: 2, n2: 4, k2: 1 })
const S2_LEFT_ONLY = leverState({ n1: 4, k1: 3, n2: 0, k2: 1 })
const S2_M1 = S2_LEFT_ONLY.M1 // 30 N·cm
const S3 = [
  {
    tag: '误区 A', short: 'A',
    q: '力臂就是支点到力的作用点的距离？',
    ans: ['✗ 这个说法不对。', '力臂是支点到力的作用线的距离（垂线段）。'],
    calc: '斜拉 α 角时：l′ = l·cos α < l（力臂变短）\n右侧第 3 格竖直拉 2.00 N → 斜拉 60° 变 4.00 N\nF₂×l′ 始终 = 30 N·cm = F₁l₁。',
    scene: { mode: 'scale', n1: 4, k1: 3, k2: 3, angle: 60, arrows: true, arms: { l1: true, prime: true }, badge: '斜拉 60°：力臂变短，示数变大', badgeColor: C_ORANGE },
  },
  {
    tag: '误区 B', short: 'B',
    q: '平衡时两边各加挂 1 个相同钩码，杠杆仍平衡？',
    ans: ['✗ 这个说法不对。', '原来 2 个@3 格 ↔ 3 个@2 格平衡（15 = 15）；各加 1 个后乘积不相等，乘积大的一端下沉。'],
    calc: '各加 1 个后：左 3 个@3 格 → 1.5×15 = 22.5 N·cm\n右 4 个@2 格 → 2.0×10 = 20.0 N·cm → 左端下沉 ↓',
    scene: { mode: 'hook', n1: 3, k1: 3, n2: 4, k2: 2, arrows: true, arms: false, badge: '各加 1 个后：左端下沉 ↓', badgeColor: C_RED },
  },
  {
    tag: '误区 C', short: 'C',
    q: '只做一组数据，就能得出普遍规律？',
    ans: ['✗ 这个说法不对。', '多次改变力和力臂做实验 → 避免偶然性，使结论具有普遍性。'],
    calc: '本课 4 组：0.5×20 = 1.0×10 = 10；1.0×15 = 1.5×10 = 15\n0.5×15 = 1.5×5 = 7.5；1.0×20 = 2.0×10 = 20\n不是求平均值，也不是为了减小误差。',
    scene: { mode: 'hook', n1: 1, k1: 4, n2: 2, k2: 2, arrows: false, arms: false, badge: '4 组数据 · 力和力臂都不同', badgeColor: C_BLUE },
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
      o.connect(g)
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
  purpose: '探究杠杆的**平衡条件**：杠杆平衡时，**动力、动力臂**与**阻力、阻力臂**之间满足什么关系？',
  principle: '杠杆平衡：**动力×动力臂 = 阻力×阻力臂**，即 **F₁l₁ = F₂l₂**。\n**力臂**：支点到**力的作用线**的距离（垂线段）。钩码竖直下拉、杠杆水平时，力臂 = 支点到挂点的**水平距离**，可直接从刻度读出。\n**斜拉**：拉力与竖直方向成 α 角时 **l′ = l·cos α**（变短），所需拉力 **F = F₁l₁ ÷ l′**（变大）。',
  apparatus: '**铁架台**、**带刻度的杠杆尺**（两侧各 5 格、每格 5 cm，两端有**平衡螺母**）、**钩码**若干（每个 50 g = **0.5 N**）、**弹簧测力计**（量程 0–5 N，分度 0.2 N）。',
}

const STEPS = [
  { short: '① 调水平·读力臂', name: '调水平读力臂' },
  { short: '② 四组数据', name: '四组钩码数据' },
  { short: '③ 斜拉测力计', name: '弹簧测力计斜拉' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 调水平读力臂：杠杆静止在倾斜位置，是平衡吗？',
  '② 四组钩码数据：F₁l₁ 与 F₂l₂ 相等吗？',
  '③ 测力计斜拉：倾角变大，示数为什么变大？',
  '④ 易错辨析：力臂、加挂钩码、多次实验',
]
const RIGHT_TIP = ['九年级 · 杠杆平衡条件', '0.5 N/个 · 每格 5 cm', '左侧 4 个@3 格：F₁l₁ = 30 N·cm', '3 个常见错误说法']

const STEP_GUIDE = [
  [
    '挂钩码前杠杆左端下沉：把**平衡螺母向右端**（较高的一端）调，使杠杆在**水平位置**平衡。',
    '支点左侧第 **2 格**挂 **2 个**钩码：F₁ = **1.0 N**，l₁ = **10 cm**。',
    '支点右侧第 **1 格**挂 **4 个**钩码：F₂ = **2.0 N**，l₂ = **5 cm**，杠杆重新水平平衡：**F₁l₁ = F₂l₂ = 10**。',
  ],
  [
    '第 1 组：左 1 个@4 格（0.5×20）↔ 右 2 个@2 格（1.0×10）→ 乘积都是 **10**。',
    '第 2 组：左 2 个@3 格（1.0×15）↔ 右 3 个@2 格（1.5×10）→ 都是 **15**。',
    '第 3 组：0.5×15 ↔ 1.5×5 → 都是 **7.5**；第 4 组：1.0×20 ↔ 2.0×10 → 都是 **20**。',
  ],
  [
    '左侧第 **3 格**挂 **4 个**钩码：F₁ = **2.0 N**，l₁ = **15 cm**，F₁l₁ = **30 N·cm**。',
    '右侧第 **3 格**用弹簧测力计**竖直向下**拉：F₂ = 30 ÷ 15 = **2.00 N**，杠杆水平平衡。',
    '保持挂点不变，让测力计**向左倾斜**：α = 30° → **2.31 N**；45° → **2.83 N**；60° → **4.00 N**（力臂变短、示数变大）。',
  ],
  [
    '误区 A：力臂是支点到**力的作用线的距离**（垂线段），不是到力的作用点的距离。',
    '误区 B：平衡组（2 个@3 格 ↔ 3 个@2 格）两边各加 1 个：1.5×15 = **22.5** > 2.0×10 = **20** → **左端下沉**。',
    '误区 C：多次改变力和力臂做实验（本课 4 组），目的是**避免偶然性、使结论具有普遍性**，不是取平均值。',
  ],
]

const STEP_NOTES = [
  [
    '**挂钩码后不再调平衡螺母**，只改变钩码个数或悬挂位置。',
    '杠杆倾斜静止也是平衡状态；实验时要调成**水平**，钩码拉力竖直向下，力臂正好在杠杆上、可直接从刻度读，也排除了杠杆自重的影响。',
  ],
  [
    '每次先挂一侧再挂另一侧，等杠杆**静止**后再读数；力臂 = 支点到挂点的水平距离 = **格数 × 5 cm**。',
    '四组数据里力和力臂都不同：只做一组（或四个量都相等）不能说明规律，多次实验是为了**避免偶然性**。',
  ],
  [
    '测力计**竖直拉时力臂最大**（= 支点到挂点的距离 15 cm），示数最小；斜拉后力臂是支点到拉力作用线的**垂线段** l′ = l·cos α。',
    '测力计量程 **0–5 N**：斜拉角越大所需拉力越大，算得超过 5 N 就超出量程（本组 60° 需 4.00 N，仍在量程内）。',
  ],
  [
    'F₁l₁ = F₂l₂ 中的力臂必须是**支点到力的作用线**的距离；两边力臂单位一致（都用 cm）即可。',
    '判断“再加钩码哪端下沉”：分别算出变化后的 **F₁l₁** 与 **F₂l₂**，乘积大的一端下沉。',
  ],
]

const CONCLUSION = [
  '实验前调水平：平衡螺母向**较高的一端**调；水平平衡的目的是**方便直接测出力臂**。\n挂钩码后只改钩码个数或悬挂位置，**不再调平衡螺母**。',
  '四组平衡数据都满足：**动力×动力臂 = 阻力×阻力臂**，即 **F₁l₁ = F₂l₂**。\n多次改变力和力臂：**避免偶然性，使结论具有普遍性**。',
  '斜拉时力臂变短：**l′ = l·cos α**；保持平衡所需拉力 **F = F₁l₁ ÷ l′ 变大**。\n竖直 2.00 N → 30° 2.31 N → 45° 2.83 N → 60° 4.00 N；**F₂×l′ 恒等于 30 N·cm**。',
  '**力臂 = 支点到力的作用线的距离**；杠杆平衡条件：**F₁l₁ = F₂l₂**。\n平衡后两侧各加相同钩码：乘积大的一端下沉；多次实验：**避免偶然性**。',
]

const HANDS_ON = {
  goal: '在写实实验台上自己动手探究杠杆的平衡条件：左侧挂 n₁ 个钩码于第 k₁ 格（动力 F₁、动力臂 l₁），右侧用钩码（n₂ 个 @ k₂ 格）或弹簧测力计斜向下拉（挂第 k₂ 格、倾角 α 可调 0°–60°），点「▶ 松手观察」看杠杆是否平衡；记录平衡数据，集齐 ≥3 组且条件有变化后得出结论',
  apparatus: [
    '铁架台（铸铁底座 + 银色立杆 + 支点夹环，对照 NB 同款预览图）',
    '带刻度的杠杆尺：全长 50 cm，两侧各 5 格、每格 5 cm，两端有平衡螺母，每格下方有挂环',
    '钩码 ×6：每个 50 g → 0.5 N，银色圆柱串挂；左右各最多挂 6 个',
    '弹簧测力计：绿色外壳、白色刻度窗 0–5 N（分度 0.2 N），红色指针随示数移动；可挂在右侧第 1–5 格并倾斜 0°–60°',
  ],
  steps: [
    '按顺序逐件装配 4 件器材：铁架台 → 杠杆尺 → 钩码 ×6 → 弹簧测力计（点器材卡或「▶ 装 下一件」）',
    '调条件（杠杆被托住保持水平）：左侧「− 少 1 个 / ＋ 多 1 个」「◀ 向支点 / 远离 ▶」调 F₁ 与 l₁；右侧选「🪝 钩码实验」调 n₂、k₂，或选「📏 测力计斜拉」调挂点 k₂ 与倾角 α（0°–60°，步长 15°）',
    '点「▶ 松手观察」：不平衡时杠杆绕支点倾斜（左端下沉 / 右端下沉），平衡时保持水平；稳定后才显示 4 个读数（F₁ / l₁ / F₂ / l₂ 或 l₂′）',
    '点「✓ 记录这组平衡数据」存下这一组（同条件不重复记；不平衡或超出量程 5 N 不能记录）；改变条件再做，至少 3 组且条件有变化',
    '点「✓ 得出结论」：三条结论（F₁l₁ = F₂l₂、力臂是垂线段 / 斜拉力臂变短示数变大、多次实验避免偶然性）',
  ],
  note: '口径（g = 10 N/kg）：每个钩码 50 g → 0.5 N；每格 5 cm；力臂 = 支点到力的作用线的距离（杠杆水平、钩码竖直下拉时 = 支点到挂点的水平距离）。测力计斜拉时 l₂′ = l₂·cos α，F₂ = F₁l₁ ÷ l₂′；算得 F₂ > 5 N 判超出量程、拉不住（左端下沉）。器材外形先对照 NB「探究杠杆的平衡条件」模板预览图与实物尺寸折算（PPC = 7.6 px/cm，杠杆尺半长 190 px、格距 38 px），与 Tab1 同一机位。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function lerp(a, b, p) { return a + (b - a) * p }
function fillBg(ctx, color = '#F4F7FA') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

/* 文字换行（按字符宽度） */
function wrapLines(ctx, text, maxW, fs = 10.6, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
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
function paragraph(ctx, text, x, y, maxW, { fs = 10.6, color = '#455A64', weight = 700, lh = 17 } = {}) {
  const lines = wrapLines(ctx, text, maxW, fs, weight)
  lines.forEach((ln, i) => txt(ctx, ln, x, y + i * lh, { color, fs, weight, baseline: 'middle' }))
  return y + lines.length * lh
}

/* 画缩放后的杠杆场景（左侧） */
function drawLever(ctx, v, o) {
  ctx.save()
  ctx.translate(SCENE_TX, SCENE_TY)
  ctx.scale(SCENE_K, SCENE_K)
  drawLeverScene(ctx, v, o)
  ctx.restore()
}

/* ---------------- 各步视图（画布与侧栏实时读数共用） ---------------- */
function step0View(t) {
  const tNut0 = 0.7
  const tNut1 = 2.2
  const tLeft = 2.5
  const tRight = 3.05
  const tilt0 = 6.4
  const tiltL = leverState({ n1: 2, k1: 2, n2: 0, k2: 1 }).tiltDeg
  const nutK = easeInOut(clamp((t - tNut0) / (tNut1 - tNut0)))
  const nutShift = lerp(-6, 4, nutK)
  let tilt = tilt0 * (1 - nutK)
  let n1 = 0
  let n2 = 0
  let badge = ''
  let badgeColor = C_BLUE
  if (t < tNut0) {
    badge = '杠杆左端下沉 · 静止'
    badgeColor = C_ORANGE
  } else if (t < tNut1) {
    badge = '平衡螺母向右调 →'
    badgeColor = C_ORANGE
  } else if (t < tLeft) {
    badge = '水平平衡 ✓'
    badgeColor = C_GREEN
  } else {
    const kL = easeInOut(clamp((t - tLeft) / 0.3))
    n1 = t >= tLeft + 0.05 ? 2 : 0
    tilt = tiltL * kL
    if (t < tRight) {
      badge = '左侧 2 个钩码 → 左端下沉 ↓'
      badgeColor = C_ORANGE
    } else {
      const kR = easeInOut(clamp((t - tRight) / 0.42))
      n2 = t >= tRight + 0.04 ? 4 : 0
      tilt = tiltL * (1 - kR)
      if (t < tRight + 0.45) {
        badge = '右侧再挂 4 个 → 回到水平'
        badgeColor = C_BLUE
      } else {
        badge = '水平平衡 ✓'
        badgeColor = C_GREEN
      }
    }
  }
  const settled = t >= tRight + 0.45
  const v = {
    n1, k1: 2, n2, k2: 1, mode: 'hook', tilt, nutShift,
    arrows: settled, arms: settled ? { l1: true, l2: true } : false,
    badge, badgeColor,
  }
  const o = { nutHint: t >= tNut0 + 0.08 && t < tNut1 + 0.3 ? '平衡螺母 → 右调' : '', nutHintDir: 1 }
  return { v, o, nutK, settled }
}

function step1View(t) {
  const idx = Math.min(TRIALS.length - 1, Math.floor(t / S1_SD))
  const lt = t - idx * S1_SD
  const tr = TRIALS[idx]
  const lsL = leverState({ n1: tr.n1, k1: tr.k1, n2: 0, k2: tr.k2 })
  const lsBoth = leverState(tr)
  const leftTilt = lsL.tiltDeg
  const aL = easeInOut(clamp(lt / 0.35))
  const aR = easeInOut(clamp((lt - 0.35) / 0.45))
  const tilt = lt < 0.35 ? leftTilt * aL : leftTilt * (1 - aR)
  const showLeft = lt > 0.04
  const showRight = lt > 0.4
  const settled = lt >= S1_SETTLE
  const v = {
    n1: showLeft ? tr.n1 : 0, k1: tr.k1, n2: showRight ? tr.n2 : 0, k2: tr.k2,
    mode: 'hook', tilt,
    arrows: settled, arms: settled ? { l1: true, l2: true } : false,
    badge: settled ? '水平平衡 ✓' : (showRight ? '挂上右侧钩码…' : '先挂左侧 → 左端下沉 ↓'),
    badgeColor: settled ? C_GREEN : C_ORANGE,
  }
  return { idx, lt, tr, lsBoth, settled, v }
}

function step2View(t) {
  const tiltL = S2_LEFT_ONLY.tiltDeg
  const kLeft = easeInOut(clamp(t / 0.35))
  let tilt
  if (t < 0.7) tilt = tiltL * kLeft
  else if (t < 1.4) tilt = tiltL * (1 - easeInOut(clamp((t - 0.7) / 0.6)))
  else tilt = 0
  const p = clamp((t - S2_T0) / (S2_T1 - S2_T0))
  // 倾角按整度取整后再算读数：画布、面板、右侧栏同一帧完全一致（不会出现 9.8 与 9.9 打架）
  const alpha = Math.round(60 * easeInOut(p))
  const ss = scaleState({ n1: 4, k1: 3, k2: 3, angleDeg: alpha })
  const showScale = t >= 0.7
  const settled = t >= 1.4
  let badge = '挂左侧 4 个钩码 @3 格'
  let badgeColor = C_ORANGE
  if (t >= 0.35 && t < 0.7) { badge = '左端下沉 ↓'; badgeColor = C_RED }
  else if (t >= 0.7 && t < 1.4) { badge = '挂弹簧测力计 · 竖直向下拉'; badgeColor = C_BLUE }
  else if (t >= 1.4 && alpha < 0.6) { badge = '竖直拉 α = 0° · 示数最小 2.00 N'; badgeColor = C_GREEN }
  else if (t >= 1.4) { badge = `斜拉 α = ${alpha}° · 水平平衡 ✓ 示数变大`; badgeColor = C_GREEN }
  const v = {
    n1: kLeft > 0 ? 4 : 0, k1: 3, k2: 3,
    mode: showScale ? 'scale' : 'hook', angle: alpha, tilt,
    arrows: settled, arms: settled ? { l1: true, prime: true } : false,
    badge, badgeColor,
  }
  return { v, alpha, ss, settled, tiltL }
}

function step3View(t) {
  const idx = Math.min(S3.length - 1, Math.floor(t / S3_SD))
  const lt = t - idx * S3_SD
  const card3 = S3[idx]
  const reveal = lt >= 0.8
  return { idx, lt, card: card3, reveal }
}

/* ================================================================== */
/* 画布顶栏 / 底栏 / 右侧面板                                           */
/* ================================================================== */
function drawTopBar(ctx, title, chips, activeIdx, rightTip) {
  const x = -344
  const y = -218
  const w = 688
  const h = 60
  card(ctx, x, y, w, h, { r: 12 })
  txt(ctx, title, x + 16, y + 19, { color: '#263238', fs: 12.8, weight: 800 })
  if (rightTip) txt(ctx, rightTip, x + w - 16, y + 19, { color: '#607D8B', fs: 9.4, weight: 700, align: 'right' })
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

/* 右侧面板通用底（x 26..336, y −158..188） */
const PANEL = { PX: 26, PY: -158, PW: 310, PH: 346 }
function panelCard(ctx, alpha = 1) {
  const { PX, PY, PW, PH } = PANEL
  ctx.save()
  ctx.globalAlpha = alpha
  card(ctx, PX, PY, PW, PH, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  ctx.restore()
  return { PX, PY, PW, PH, PC: PX + PW / 2 }
}

function box(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E3EAF2', lw = 1.2, r = 9 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}

/* ---------------- ① 调水平·读力臂 ---------------- */
function drawStep0(ctx, t) {
  fillBg(ctx)
  const { v, o } = step0View(t)
  drawLever(ctx, v, o)

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '① 调水平 · 读力臂', PX + 14, PY + 22, { color: '#263238', fs: 12.4, weight: 800 })

  if (t < 2.25) {
    // 钩子问题卡
    box(ctx, PX + 12, PY + 40, PW - 24, 52, { fill: '#FFF8E1', stroke: '#FFE082' })
    txt(ctx, '🤔 杠杆静止在倾斜位置（左端下沉），', PX + 22, PY + 57, { color: '#6A4A12', fs: 10.6, weight: 800 })
    txt(ctx, '它是平衡状态吗？', PX + 22, PY + 76, { color: '#6A4A12', fs: 10.6, weight: 800 })
    const opts = [
      ['A', '不是平衡，杠杆歪了'],
      ['B', '是平衡，静止就是平衡状态'],
      ['C', '只有水平静止才是平衡'],
    ]
    opts.forEach(([k, s], i) => {
      const y = PY + 112 + i * 30
      const on = i === 1 && t >= 1.6
      box(ctx, PX + 14, y - 12, PW - 28, 25, { fill: on ? '#E8F5E9' : '#FAFCFE', stroke: on ? '#66BB6A' : '#DDE5ED', r: 7, lw: 1 })
      txt(ctx, k, PX + 30, y + 0.5, { color: on ? C_GREEN : '#546E7A', fs: 10.6, weight: 800, align: 'center' })
      txt(ctx, s, PX + 44, y + 0.5, { color: on ? '#1B5E20' : '#455A64', fs: 10.2, weight: 700 })
    })
    txt(ctx, t >= 1.6 ? '💡 先记住 B：静止（无论是否水平）都是平衡状态' : '💭 先想一想：静止的杠杆算不算平衡？', PX + 16, PY + 222, { color: t >= 1.6 ? C_GREEN : '#78909C', fs: 9.8, weight: 800 })
    box(ctx, PX + 12, PY + 244, PW - 24, 84, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, '那实验前为什么要调水平？', PX + 22, PY + 262, { color: '#263238', fs: 10.4, weight: 800 })
    paragraph(ctx, '杠杆倾斜时，钩码拉力的力臂不在杠杆尺上，不便直接读刻度；调节平衡螺母 →', PX + 22, PY + 284, PW - 44, { fs: 9.6, color: '#546E7A', lh: 16 })
  } else if (t < 3.95) {
    // 揭晓卡：为什么调水平
    box(ctx, PX + 12, PY + 40, PW - 24, 50, { fill: '#E8F5E9', stroke: '#A5D6A7' })
    txt(ctx, '✓ 揭晓：B 正确', PX + 22, PY + 57, { color: '#1B5E20', fs: 11.2, weight: 800 })
    txt(ctx, '倾斜静止也是平衡状态（静止 = 平衡）', PX + 22, PY + 76, { color: '#2E7D32', fs: 9.8, weight: 700 })
    txt(ctx, '实验前先调水平，是为了——', PX + 16, PY + 108, { color: '#263238', fs: 10.6, weight: 800 })
    let y = PY + 128
    y = paragraph(ctx, '• 钩码拉力竖直向下，杠杆水平时力臂正好在杠杆尺上：力臂 = 支点到挂点的水平距离，可直接从刻度读出。', PX + 16, y, PW - 32, { fs: 10.2, color: '#37474F', lh: 16.5 })
    y = paragraph(ctx, '• 杠杆自身先在水平位置调平，排除杠杆自重对实验的影响。', PX + 16, y + 4, PW - 32, { fs: 10.2, color: '#37474F', lh: 16.5 })
    box(ctx, PX + 12, y + 6, PW - 24, 56, { fill: '#FFF3E0', stroke: '#FFCC80' })
    txt(ctx, '平衡螺母：向较高的一端调', PX + 22, y + 24, { color: '#E65100', fs: 10.8, weight: 800 })
    txt(ctx, t < 2.9 ? '左端下沉 → 右端较高 → 螺母向右调 →' : '左端下沉 → 螺母向右调 → 水平平衡 ✓', PX + 22, y + 44, { color: '#8D4E00', fs: 9.8, weight: 700 })
  } else {
    // 读数卡
    txt(ctx, '挂钩码：左 2 个@2 格 · 右 4 个@1 格', PX + 14, PY + 46, { color: '#546E7A', fs: 9.8, weight: 800 })
    const rows = [
      { c: C_ORANGE, side: '左侧 · 动力', f: `F₁ = ${S0_BOTH.F1.toFixed(1)} N`, l: `l₁ = ${S0_BOTH.l1} cm`, fl: `F₁l₁ = ${S0_BOTH.M1.toFixed(1)}`, sub: '2 个 × 0.5 N · 2 格 × 5 cm' },
      { c: C_BLUE, side: '右侧 · 阻力', f: `F₂ = ${S0_BOTH.F2.toFixed(1)} N`, l: `l₂ = ${S0_BOTH.l2} cm`, fl: `F₂l₂ = ${S0_BOTH.M2.toFixed(1)}`, sub: '4 个 × 0.5 N · 1 格 × 5 cm' },
    ]
    rows.forEach((r, i) => {
      const yy = PY + 64 + i * 78
      box(ctx, PX + 12, yy, PW - 24, 68, { fill: '#FAFCFE', stroke: '#DDE5ED' })
      ctx.fillStyle = r.c
      rr(ctx, PX + 12, yy + 8, 4, 52, 2)
      ctx.fill()
      txt(ctx, r.side, PX + 26, yy + 16, { color: r.c, fs: 10.4, weight: 800 })
      txt(ctx, r.fl, PX + PW - 24, yy + 16, { color: r.c, fs: 11, weight: 800, align: 'right', font: MONO })
      txt(ctx, `${r.f}   ·   ${r.l}`, PX + 26, yy + 38, { color: '#263238', fs: 11.2, weight: 800, font: MONO })
      txt(ctx, r.sub, PX + 26, yy + 56, { color: '#78909C', fs: 8.8, weight: 700 })
    })
    box(ctx, PX + 12, PY + 228, PW - 24, 46, { fill: '#E8F5E9', stroke: '#A5D6A7' })
    txt(ctx, 'F₁l₁ = F₂l₂  ✓  10 = 10', PX + PW / 2, PY + 251, { color: '#1B5E20', fs: 13.4, weight: 900, align: 'center', font: MONO })
    box(ctx, PX + 12, PY + 282, PW - 24, 50, { fill: '#FFF8E1', stroke: '#FFE082' })
    txt(ctx, '⚠ 挂钩码后不再调平衡螺母，', PX + 22, PY + 299, { color: '#6A4A12', fs: 9.8, weight: 800 })
    txt(ctx, '只改钩码个数或悬挂位置。', PX + 22, PY + 316, { color: '#6A4A12', fs: 9.8, weight: 800 })
  }
}

/* ---------------- ② 四组钩码数据 ---------------- */
function drawStep1(ctx, t) {
  fillBg(ctx)
  const { v, settled } = step1View(t)
  drawLever(ctx, v)

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '② 实验记录（钩码：0.5 N/个 · 每格 5 cm）', PX + 14, PY + 22, { color: '#263238', fs: 11.6, weight: 800 })

  // 表头
  const cols = ['次数', 'F₁/N', 'l₁/cm', 'F₁l₁', 'F₂/N', 'l₂/cm', 'F₂l₂']
  const widths = [32, 42, 42, 46, 42, 42, 46] // 292
  const xs = []
  let cx0 = PX + (PW - 292) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  box(ctx, PX + 8, PY + 38, PW - 16, 24, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 6 })
  cols.forEach((c, i) => txt(ctx, c, xs[i], PY + 50.5, { color: '#546E7A', fs: 9.2, weight: 800, align: 'center', font: MONO }))

  const idx = Math.min(TRIALS.length - 1, Math.floor(t / S1_SD))
  TRIALS.forEach((tr, r) => {
    const rr0 = leverState(tr)
    const y = PY + 78 + r * 31
    const done = t >= r * S1_SD + S1_SETTLE
    const cur = r === idx && t < TRIALS.length * S1_SD
    if (cur) box(ctx, PX + 8, y - 14, PW - 16, 28, { fill: '#FFF3E0', stroke: '#FFCC80', r: 6, lw: 1.1 })
    const cText = done ? '#263238' : '#B0BEC5'
    const cHi = done ? (r === idx ? C_ORANGE : C_TEAL) : '#B0BEC5'
    const vals = done
      ? [`#${r + 1}`, rr0.F1.toFixed(1), String(rr0.l1), rr0.M1.toFixed(1), rr0.F2.toFixed(1), String(rr0.l2), rr0.M2.toFixed(1)]
      : [`#${r + 1}`, '…', '…', '…', '…', '…', '…']
    vals.forEach((s, i) => {
      const isProd = i === 3 || i === 6
      txt(ctx, s, xs[i], y + 0.5, { color: isProd ? cHi : cText, fs: isProd ? 10.4 : 9.6, weight: isProd ? 800 : 700, align: 'center', font: MONO })
    })
  })

  const yAfter = PY + 78 + TRIALS.length * 31 // PY+202
  const allDone = t >= (TRIALS.length - 1) * S1_SD + S1_SETTLE
  if (allDone) {
    box(ctx, PX + 12, yAfter - 2, PW - 24, 100, { fill: '#E8F5E9', stroke: '#A5D6A7' })
    txt(ctx, '观察四组数据：', PX + 22, yAfter + 14, { color: '#1B5E20', fs: 10.4, weight: 800 })
    txt(ctx, 'F₁l₁：10 → 15 → 7.5 → 20 N·cm', PX + 22, yAfter + 33, { color: '#2E7D32', fs: 9.6, weight: 700 })
    txt(ctx, 'F₂l₂：10 → 15 → 7.5 → 20 N·cm（每次相等）', PX + 22, yAfter + 49, { color: '#2E7D32', fs: 9.6, weight: 700 })
    txt(ctx, '杠杆平衡条件：F₁l₁ = F₂l₂', PX + PW / 2, yAfter + 78, { color: '#1B5E20', fs: 12.6, weight: 900, align: 'center', font: MONO })
  } else {
    box(ctx, PX + 12, yAfter - 2, PW - 24, 96, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, '每做完一组，算一算：', PX + 22, yAfter + 16, { color: '#37474F', fs: 10.2, weight: 800 })
    paragraph(ctx, '动力×动力臂 与 阻力×阻力臂 各是多少？它们相等吗？', PX + 22, yAfter + 38, PW - 44, { fs: 9.8, color: '#546E7A', lh: 16 })
    paragraph(ctx, '做完一组点下一组：换不同的钩码个数、不同的悬挂位置。', PX + 22, yAfter + 72, PW - 44, { fs: 9.4, color: '#78909C', lh: 15 })
  }
  txt(ctx, '注：力臂 = 格数 × 5 cm；左右两侧钩码均竖直向下拉。', PX + 16, PY + 322, { color: '#90A4AE', fs: 8.8, weight: 700 })
  void settled
}

/* ---------------- ③ 弹簧测力计斜拉 ---------------- */
function drawStep2(ctx, t) {
  fillBg(ctx)
  const { v, alpha, ss, settled } = step2View(t)
  drawLever(ctx, v)

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '③ 弹簧测力计斜向下拉（右侧第 3 格）', PX + 14, PY + 22, { color: '#263238', fs: 11.8, weight: 800 })

  // 固定条件（两行手工断行：公式不拆开）
  box(ctx, PX + 12, PY + 32, PW - 24, 50, { fill: '#FFF3E0', stroke: '#FFCC80' })
  txt(ctx, '左侧固定：4 个钩码@3 格 → F₁ = 2.0 N、l₁ = 15 cm', PX + 22, PY + 48, { color: '#8D4E00', fs: 9.2, weight: 700 })
  txt(ctx, `F₁l₁ = 2.0 N × 15 cm = ${S2_M1.toFixed(0)} N·cm（右侧只需测 F₂ 与 l₂′）`, PX + 22, PY + 66, { color: '#8D4E00', fs: 9.2, weight: 800 })

  // 实时读数三格
  const bw = (PW - 36) / 3
  const bgy = PY + 88
  const live = [
    { k: '倾角 α', v: settled ? `${alpha}°` : '—', c: C_PURPLE },
    { k: '力臂 l₂′', v: settled ? `${ss.l2Eff.toFixed(1)} cm` : '—', c: C_TEAL },
    { k: '示数 F₂', v: settled ? `${ss.F2.toFixed(2)} N` : '—', c: C_RED },
  ]
  live.forEach((b, i) => {
    const bx = PX + 12 + i * (bw + 6)
    box(ctx, bx, bgy, bw, 46, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    txt(ctx, b.k, bx + bw / 2, bgy + 13, { color: '#78909C', fs: 8.6, weight: 800, align: 'center' })
    txt(ctx, b.v, bx + bw / 2, bgy + 32, { color: settled ? b.c : '#B0BEC5', fs: i === 2 ? 15 : 13.4, weight: 900, align: 'center', font: MONO })
  })

  // 快照表
  const cols = ['α', 'l₂′ = l₂·cos α', '示数 F₂', 'F₂×l₂′']
  const widths = [42, 92, 76, 78] // 288
  const xs = []
  let cx0 = PX + (PW - 288) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  box(ctx, PX + 8, PY + 140, PW - 16, 23, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 6 })
  cols.forEach((c, i) => txt(ctx, c, xs[i], PY + 152, { color: '#546E7A', fs: 9, weight: 800, align: 'center' }))

  let activeRow = -1
  SNAP.forEach((row, i) => {
    if (t >= row.t) activeRow = i
  })
  SNAP.forEach((row, i) => {
    const y = PY + 174 + i * 24
    const lit = t >= row.t
    if (i === activeRow) box(ctx, PX + 8, y - 11.5, PW - 16, 23, { fill: '#FFF3E0', stroke: '#FFCC80', r: 6, lw: 1.1 })
    const cTxt = lit ? '#263238' : '#B0BEC5'
    const vals = lit
      ? [`${row.a}°`, `${row.l2.toFixed(1)} cm`, `${row.F.toFixed(2)} N`, `${row.M.toFixed(1)} N·cm`]
      : ['…', '…', '…', '…']
    vals.forEach((s, j) => txt(ctx, s, xs[j], y + 0.5, {
      color: j === 2 && lit ? C_RED : cTxt, fs: 9.6, weight: j === 2 ? 800 : 700, align: 'center', font: j === 0 ? FONT : MONO,
    }))
  })

  const yBox = PY + 264
  if (t >= S2_T1) {
    box(ctx, PX + 12, yBox, PW - 24, 52, { fill: '#E8F5E9', stroke: '#A5D6A7' })
    paragraph(ctx, '结论：α 越大 → 力臂 l₂′ 越短 → 示数 F₂ 越大；F₂×l₂′ 始终 = 30 N·cm = F₁l₁', PX + 22, yBox + 17, PW - 44, { fs: 9.8, color: '#1B5E20', lh: 15 })
  } else {
    box(ctx, PX + 12, yBox, PW - 24, 52, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    paragraph(ctx, '观察：测力计竖直拉时力臂最大；向左倾斜后，力臂（垂线段）怎么变？示数怎么变？', PX + 22, yBox + 17, PW - 44, { fs: 9.6, color: '#546E7A', lh: 15 })
  }
  txt(ctx, '测力计量程 0–5 N · 分度 0.2 N；F₂ = F₁l₁ ÷ l₂′', PX + PW / 2, PY + 330, { color: '#78909C', fs: 8.4, weight: 700, align: 'center' })
}

/* ---------------- ④ 易错辨析 ---------------- */
function drawStep3(ctx, t) {
  fillBg(ctx)
  const { idx, card: c3, reveal } = step3View(t)
  drawLever(ctx, c3.scene)

  const { PX, PY, PW } = panelCard(ctx)
  // 标签 + 进度点
  rr(ctx, PX + 14, PY + 12, 62, 20, 10)
  ctx.fillStyle = '#FFE0B2'
  ctx.fill()
  txt(ctx, c3.tag, PX + 45, PY + 22.5, { color: '#E65100', fs: 10.4, weight: 800, align: 'center' })
  S3.forEach((s, i) => {
    void s
    ctx.beginPath()
    ctx.arc(PX + PW - 22 - (2 - i) * 14, PY + 22, 4, 0, Math.PI * 2)
    ctx.fillStyle = i === idx ? '#FB8C00' : i < idx ? '#A5D6A7' : '#CFD8DC'
    ctx.fill()
  })

  const qy = PY + 46
  const nextY = paragraph(ctx, `「${c3.q}」`, PX + 14, qy, PW - 28, { fs: 12.2, color: '#263238', weight: 800, lh: 19 })
  const y0 = Math.max(nextY + 6, PY + 92)

  if (!reveal) {
    box(ctx, PX + 12, y0, PW - 24, 56, { fill: '#FFF8E1', stroke: '#FFE082' })
    txt(ctx, '🤔 想一想：这个说法对吗？', PX + 22, y0 + 19, { color: '#6A4A12', fs: 10.8, weight: 800 })
    txt(ctx, '结合左侧演示的读数判断。', PX + 22, y0 + 39, { color: '#8D6E63', fs: 9.6, weight: 700 })
    // 两个待定判断块
    box(ctx, PX + 12, y0 + 68, (PW - 32) / 2, 30, { fill: '#FAFCFE', stroke: '#DDE5ED' })
    txt(ctx, '✓ 对', PX + 12 + (PW - 32) / 4, y0 + 83.5, { color: '#90A4AE', fs: 10.6, weight: 800, align: 'center' })
    box(ctx, PX + 20 + (PW - 32) / 2, y0 + 68, (PW - 32) / 2, 30, { fill: '#FAFCFE', stroke: '#DDE5ED' })
    txt(ctx, '✗ 错', PX + 20 + (PW - 32) * 0.75, y0 + 83.5, { color: '#90A4AE', fs: 10.6, weight: 800, align: 'center' })
  } else {
    box(ctx, PX + 12, y0, PW - 24, 46, { fill: '#FFEBEE', stroke: '#EF9A9A' })
    txt(ctx, c3.ans[0], PX + 22, y0 + 15, { color: '#B71C1C', fs: 11, weight: 800 })
    paragraph(ctx, c3.ans[1], PX + 22, y0 + 33, PW - 44, { fs: 9.6, color: '#8E2020', lh: 14 })
    const yc = y0 + 56
    box(ctx, PX + 12, yc, PW - 24, 112, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, '算一算 / 记一记', PX + 22, yc + 16, { color: '#1565C0', fs: 9.8, weight: 800 })
    const lines = c3.calc.split('\n')
    lines.forEach((ln, i) => {
      txt(ctx, ln, PX + 22, yc + 36 + i * 17, { color: '#37474F', fs: 9.4, weight: 700, font: /[0-9]/.test(ln[0]) || ln.includes('×') ? MONO : FONT })
    })
    const yTip = yc + 122
    if (yTip + 34 < PY + 340) {
      const tips = ['力臂 = 支点到力的作用线的垂线段', '先算两边乘积，再判断哪端下沉', '多次实验：避免偶然性，找普遍规律']
      box(ctx, PX + 12, yTip, PW - 24, 34, { fill: '#E8F5E9', stroke: '#A5D6A7' })
      txt(ctx, `✓ ${tips[idx]}`, PX + 22, yTip + 17.5, { color: '#1B5E20', fs: 10, weight: 800 })
    }
  }
}

/* 底栏一句话：与画布/面板同一节拍（没演示到的地方不提前剧透结论） */
function footText(step, t) {
  if (step === 0) {
    if (t < 2.25) return '想一想：杠杆静止在倾斜位置（左端下沉）算平衡吗？实验前为什么要把它调成水平？'
    if (t < 3.95) return '倾斜静止也是平衡状态；调成水平：钩码竖直下拉时力臂正好落在杠杆尺上，可从刻度直接读 → 平衡螺母向较高的一端调'
    return '调水平：平衡螺母向较高的一端调 → 钩码竖直下拉时，力臂 = 支点到挂点的水平距离（格数 × 5 cm）；F₁l₁ = F₂l₂ = 10'
  }
  if (step === 1) {
    const allDone = t >= (TRIALS.length - 1) * S1_SD + S1_SETTLE
    if (!allDone) return '每一组：分别算出动力×动力臂 F₁l₁ 与阻力×阻力臂 F₂l₂，比一比它们相等吗？注意四组力和力臂都不同'
    return '四组：0.5×20 = 1.0×10 = 10 · 1.0×15 = 1.5×10 = 15 · 0.5×15 = 1.5×5 = 7.5 · 1.0×20 = 2.0×10 = 20 → F₁l₁ = F₂l₂'
  }
  if (step === 2) {
    if (t < 1.4) return '左侧 4 个钩码@3 格（F₁l₁ = 30 N·cm）→ 右侧第 3 格用弹簧测力计竖直向下拉'
    if (t < S2_T1) return '斜拉：拉力向左倾斜、与竖直方向成 α 角 → 力臂 l₂′ = l₂·cos α 怎么变？示数 F₂ 怎么变？'
    return '斜拉：l₂′ = l₂·cos α 变短 → 示数变大（竖直 2.00 N → 30° 2.31 → 45° 2.83 → 60° 4.00 N），F₂×l₂′ 恒 = 30 N·cm'
  }
  const idx = Math.min(S3.length - 1, Math.floor(t / S3_SD))
  const reveal = t - idx * S3_SD >= 0.8
  if (reveal) {
    return [
      '易错 A：力臂是支点到力的作用线的距离（垂线段）—— 斜拉时 l′ = l·cos α 变短，示数变大',
      '易错 B：两边各加 1 个钩码 → 1.5×15 = 22.5 > 2.0×10 = 20 → 乘积大的左端下沉',
      '易错 C：多次改变力和力臂做实验 → 避免偶然性，使结论具有普遍性（不是求平均值）',
    ][idx]
  }
  return '🤔 想一想：这个说法对吗？结合左侧演示的读数来判断，再看看揭晓的结论'
}

function drawScene(ctx, step, t, clock, compact) {
  if (step === 0) drawStep0(ctx, t)
  else if (step === 1) drawStep1(ctx, t)
  else if (step === 2) drawStep2(ctx, t)
  else drawStep3(ctx, t)
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  drawBottom(ctx, footText(step, t), 'good')
  void clock
  void compact
}

/* ================================================================== */
/* 手机横屏 clean：左侧演示区铺满画布（顶部双轻卡 + 底部结论条）          */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_FONT = '"Microsoft YaHei","PingFang SC","Segoe UI",sans-serif'
/* 杠杆 rig 放大后放在左侧：支点 x=-145，木台 y=186，右侧留给主信息卡 */
const CLEAN_RIG_K = 0.78
const CLEAN_RIG_TX = -145
const CLEAN_RIG_TY = 186 - 196 * CLEAN_RIG_K
const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
}
const CLEAN_TITLES = [
  '① 调水平·读力臂：杠杆静止在倾斜位置，是平衡吗？',
  '② 四组钩码数据：F₁l₁ 与 F₂l₂ 相等吗？',
  '③ 测力计斜拉：倾角 α 变大，示数为什么变大？',
  '④ 易错辨析：力臂、加挂钩码、多次实验',
]
const CLEAN_FOOT = [
  '调水平：平衡螺母向较高的一端调；钩码竖直下拉时力臂 = 格数×5 cm，F₁l₁ = F₂l₂ = 10 N·cm',
  '四组都满足 F₁l₁ = F₂l₂（10 · 15 · 7.5 · 20 N·cm）→ 杠杆平衡条件：F₁l₁ = F₂l₂',
  '斜拉：l₂′ = l₂·cos α 变短 → 示数变大；竖直 2.00 N → 60° 4.00 N，F₂×l₂′ 恒为 30 N·cm',
  '力臂是垂线段 · 两边各加 1 个钩码乘积大端下沉 · 多次实验避免偶然性，结论才有普遍性',
]
const CLEAN_ERR_TOPIC = ['力臂的定义', '各加 1 个钩码', '多次实验目的']
const CLEAN_ERR_KEY = ['垂线段是力臂', '乘积大端下沉', '避免偶然性']

function cleanTxt2(ctx, s, x, y, { fs = 11.2, weight = 800, color = '#37474F', align = 'center', baseline = 'middle', font } = {}) {
  ctx.save()
  ctx.fillStyle = color
  ctx.font = `${weight} ${fs}px ${font || CLEAN_FONT}`
  ctx.textAlign = align
  ctx.textBaseline = baseline
  ctx.fillText(s, x, y)
  ctx.restore()
}
function cleanFitTxt2(ctx, s, x, y, maxW, opts = {}) {
  let fs = opts.fs || 11.2
  const minFs = opts.minFs || 10.4
  const weight = opts.weight || 800
  const font = opts.font || CLEAN_FONT
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  while (fs > minFs && ctx.measureText(s).width > maxW) {
    fs -= 0.25
    ctx.font = `${weight} ${fs}px ${font}`
  }
  ctx.restore()
  cleanTxt2(ctx, s, x, y, { ...opts, fs })
}
function cleanWrap(ctx, text, maxW, fs, weight) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${CLEAN_FONT}`
  const out = []
  for (const para of String(text).split('\n')) {
    let cur = ''
    for (const ch of para) {
      if (cur && ctx.measureText(cur + ch).width > maxW) {
        out.push(cur)
        cur = ch
      } else cur += ch
    }
    out.push(cur)
  }
  ctx.restore()
  return out
}
function cleanPara(ctx, text, x, y, maxW, { fs = 10.4, color = '#455A64', weight = 700, lh = 15 } = {}) {
  const lines = cleanWrap(ctx, text, maxW, fs, weight)
  lines.forEach((ln, i) => cleanTxt2(ctx, ln, x, y + i * lh, { color, fs, weight, align: 'left' }))
  return y + lines.length * lh
}
function cleanBox(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E3EAF2', lw = 1.2, r = 9 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}

/* 左栏 2×2 小读数卡（与 HTML 右栏同一份 cleanLive） */
function drawCleanStats(ctx, items) {
  card(ctx, -314, -86, 226, 52, { r: 10, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
  items.forEach(([label, value, color], i) => {
    const col = i % 2
    const row = Math.floor(i / 2)
    const x = -314 + col * 113
    const y = -86 + row * 26
    if (col === 1) {
      ctx.save()
      ctx.strokeStyle = '#EEF2F6'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y + 4)
      ctx.lineTo(x, y + 22)
      ctx.stroke()
      ctx.restore()
    }
    cleanTxt2(ctx, label, x + 9, y + 8.5, { fs: 10.0, weight: 700, color: '#78909C', align: 'left' })
    cleanFitTxt2(ctx, value, x + 9, y + 19.2, 96, { fs: 11.4, weight: 900, color, align: 'left', minFs: 10.2 })
  })
}

function drawCleanTop2(ctx, left, right, tone = 'info') {
  const t = CLEAN_TONE[tone] || CLEAN_TONE.info
  card(ctx, -314, -123, 354, 28, { r: 10, fill: 'rgba(255,255,255,0.96)', stroke: '#DDE5ED' })
  cleanFitTxt2(ctx, left, -302, -109, 330, { fs: 11.4, weight: 800, color: '#263238', align: 'left', minFs: 10.4 })
  card(ctx, 48, -123, 266, 28, { r: 10, fill: t.fill, stroke: t.stroke })
  cleanFitTxt2(ctx, right, 181, -109, 244, { fs: 10.8, weight: 800, color: t.color, align: 'center', minFs: 10.2 })
}

function drawCleanSummary2(ctx, text) {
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
  cleanTxt2(ctx, text, 0, 209.8, { fs, weight: 800, color: '#FFFFFF', align: 'center' })
  ctx.restore()
}

function cleanLever(ctx, v, o = {}) {
  ctx.save()
  ctx.translate(CLEAN_RIG_TX, CLEAN_RIG_TY)
  ctx.scale(CLEAN_RIG_K, CLEAN_RIG_K)
  drawLeverScene(ctx, v, o)
  ctx.restore()
}

/* 与 HTML 右栏实时读数同一份派生 */
function cleanLive(step, t) {
  if (step === 0) {
    const v = step0View(t)
    let stateTxt = '水平平衡 ✓'
    let stateCol = C_GREEN
    if (t < 0.7) { stateTxt = '倾斜静止'; stateCol = C_ORANGE }
    else if (t < 2.2) { stateTxt = '调螺母中'; stateCol = C_ORANGE }
    else if (t < 2.5) { stateTxt = '水平平衡 ✓'; stateCol = C_GREEN }
    else if (t < 3.1) { stateTxt = '左端下沉'; stateCol = C_ORANGE }
    else if (t < 3.5) { stateTxt = '挂右侧中'; stateCol = C_BLUE }
    return [
      ['杠杆状态', stateTxt, stateCol],
      ['F₁ / l₁', v.settled ? '1.0N/10cm' : '—', C_RED],
      ['F₂ / l₂', v.settled ? '2.0N/5cm' : '—', C_BLUE],
      ['F₁l₁=F₂l₂', v.settled ? '10 = 10' : '—', C_GREEN],
    ]
  }
  if (step === 1) {
    const v = step1View(t)
    const allDone = t >= (TRIALS.length - 1) * S1_SD + S1_SETTLE
    return [
      ['当前组', `${v.idx + 1}/4 组`, C_BLUE],
      ['F₁l₁', v.settled ? `${v.lsBoth.M1.toFixed(1)} N·cm` : '—', C_ORANGE],
      ['F₂l₂', v.settled ? `${v.lsBoth.M2.toFixed(1)} N·cm` : '—', C_TEAL],
      ['规律', allDone ? 'F₁l₁=F₂l₂' : (v.settled ? '本组相等' : '—'), C_GREEN],
    ]
  }
  if (step === 2) {
    const v = step2View(t)
    return [
      ['倾角 α', v.settled ? `${v.alpha}°` : '—', C_PURPLE],
      ['力臂 l₂′', v.settled ? `${v.ss.l2Eff.toFixed(1)} cm` : '—', C_TEAL],
      ['示数 F₂', v.settled ? `${v.ss.F2.toFixed(2)} N` : '—', C_RED],
      ['F₂×l₂′', v.settled ? `${(v.ss.F2 * v.ss.l2Eff).toFixed(1)} N·cm` : '—', C_GREEN],
    ]
  }
  const v = step3View(t)
  return [
    ['当前误区', ['A 力臂定义', 'B 加钩码', 'C 多组实验'][v.idx], C_BLUE],
    ['判断', '✗ 说法错误', C_RED],
    ['关键', CLEAN_ERR_KEY[v.idx], C_GREEN],
    ['易错点', '先算乘积再判断', C_TEAL],
  ]
}

function cleanStatus(step, t) {
  if (step === 0) {
    if (t < 0.7) return ['杠杆左端下沉 · 静止', 'warn']
    if (t < 2.2) return ['平衡螺母向右调 →', 'warn']
    if (t < 2.5) return ['水平平衡 ✓', 'ok']
    if (t < 3.1) return ['挂左侧 2 个 → 左端下沉 ↓', 'warn']
    if (t < 3.5) return ['挂右侧 4 个 → 回水平', 'info']
    return ['水平平衡 ✓ F₁l₁=F₂l₂=10', 'ok']
  }
  if (step === 1) {
    if (t < 0.35) return ['准备：左侧 1 个@4 格', 'info']
    const v = step1View(t)
    if (v.settled) return [`水平平衡 ✓ 第 ${v.idx + 1} 组 / 4`, 'ok']
    if (v.v.badge.includes('右侧')) return ['挂上右侧钩码…', 'info']
    return ['先挂左侧 → 左端下沉 ↓', 'warn']
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < 0.35) return ['准备：左侧 4 个@3 格', 'info']
    const tone = v.settled ? 'ok' : (v.v.badge.includes('下沉') ? 'warn' : 'info')
    return [v.v.badge, tone]
  }
  const v = step3View(t)
  return [`易错 ${v.card.short} · ${CLEAN_ERR_TOPIC[v.idx]}`, 'warn']
}

/* ---------------- clean ① 调水平·读力臂 ---------------- */
function drawCleanStep0(ctx, t) {
  const { v } = step0View(t)
  cleanLever(ctx, { ...v, badge: '' })
  const PX = 28
  const PY = -86
  const PW = 286
  const PH = 276
  card(ctx, PX, PY, PW, PH, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '① 调水平 · 读力臂', PX + 12, PY + 16, { fs: 11.8, weight: 800, color: '#263238', align: 'left' })

  if (t < 2.25) {
    cleanBox(ctx, PX + 12, PY + 30, PW - 24, 46, { fill: '#FFF8E1', stroke: '#FFE082', r: 8 })
    cleanTxt2(ctx, '🤔 杠杆静止在倾斜位置（左端下沉），', PX + 22, PY + 43, { color: '#6A4A12', fs: 10.6, weight: 800, align: 'left' })
    cleanTxt2(ctx, '它是平衡状态吗？', PX + 22, PY + 60, { color: '#6A4A12', fs: 10.6, weight: 800, align: 'left' })
    const opts = [
      ['A', '不是平衡，杠杆歪了'],
      ['B', '是平衡，静止就是平衡状态'],
      ['C', '只有水平静止才是平衡'],
    ]
    opts.forEach(([k, s], i) => {
      const y = PY + 86 + i * 28
      const on = i === 1 && t >= 1.6
      cleanBox(ctx, PX + 12, y, PW - 24, 24, { fill: on ? '#E8F5E9' : '#FAFCFE', stroke: on ? '#66BB6A' : '#DDE5ED', r: 7, lw: 1 })
      cleanTxt2(ctx, k, PX + 28, y + 12.5, { color: on ? C_GREEN : '#546E7A', fs: 10.6, weight: 800 })
      cleanTxt2(ctx, s, PX + 42, y + 12.5, { color: on ? '#1B5E20' : '#455A64', fs: 10.4, weight: 700, align: 'left' })
    })
    cleanFitTxt2(ctx, t >= 1.6 ? '💡 先记住 B：静止就是平衡状态' : '💭 想一想：静止的杠杆算不算平衡？', PX + 14, PY + 183, PW - 28, {
      color: t >= 1.6 ? C_GREEN : '#78909C', fs: 10.2, weight: 800, align: 'left', minFs: 10.0,
    })
    cleanBox(ctx, PX + 12, PY + 196, PW - 24, 68, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    cleanTxt2(ctx, '实验前为什么要调水平？', PX + 22, PY + 210, { color: '#263238', fs: 10.6, weight: 800, align: 'left' })
    cleanPara(ctx, '钩码竖直下拉，调水平后力臂正好落在杠杆尺上，可直接从刻度读出；也排除杠杆自重的影响。', PX + 22, PY + 225, PW - 44, { fs: 10.2, color: '#546E7A', lh: 13.5 })
  } else if (t < 3.95) {
    cleanBox(ctx, PX + 12, PY + 30, PW - 24, 48, { fill: '#E8F5E9', stroke: '#A5D6A7', r: 8 })
    cleanTxt2(ctx, '✓ 揭晓：B 正确', PX + 22, PY + 45, { color: '#1B5E20', fs: 11.4, weight: 800, align: 'left' })
    cleanTxt2(ctx, '倾斜静止也是平衡状态（静止 = 平衡）', PX + 22, PY + 63, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left' })
    cleanTxt2(ctx, '实验前先调水平，是为了——', PX + 14, PY + 96, { color: '#263238', fs: 10.8, weight: 800, align: 'left' })
    cleanTxt2(ctx, '• 力臂正好在杠杆尺上，可从刻度直接读', PX + 14, PY + 114, { color: '#37474F', fs: 10.4, weight: 700, align: 'left' })
    cleanTxt2(ctx, '• 先调平杠杆，排除杠杆自重的影响', PX + 14, PY + 130, { color: '#37474F', fs: 10.4, weight: 700, align: 'left' })
    cleanBox(ctx, PX + 12, PY + 146, PW - 24, 64, { fill: '#FFF3E0', stroke: '#FFCC80', r: 8 })
    cleanTxt2(ctx, '平衡螺母：向较高的一端调', PX + 22, PY + 160, { color: '#E65100', fs: 10.8, weight: 800, align: 'left' })
    cleanFitTxt2(ctx, '左端下沉 → 右端较高 → 螺母向右调', PX + 22, PY + 177, PW - 44, { color: '#8D4E00', fs: 10.4, weight: 700, align: 'left', minFs: 10.2 })
    cleanFitTxt2(ctx, t < 2.9 ? '正在调平衡螺母…' : '水平平衡 ✓ 调好了', PX + 22, PY + 194, PW - 44, { color: t < 2.9 ? '#8D4E00' : C_GREEN, fs: 10.6, weight: 800, align: 'left', minFs: 10.2 })
  } else {
    cleanTxt2(ctx, '挂钩码：左 2 个@2 格 · 右 4 个@1 格', PX + 14, PY + 38, { color: '#546E7A', fs: 10.4, weight: 800, align: 'left' })
    const rows = [
      { c: C_ORANGE, side: '左侧 · 动力 F₁', line2: `F₁=1.0 N · l₁=${S0_BOTH.l1} cm`, line3: `F₁l₁ = 1.0×${S0_BOTH.l1} = ${S0_BOTH.M1.toFixed(1)} N·cm` },
      { c: C_BLUE, side: '右侧 · 阻力 F₂', line2: `F₂=2.0 N · l₂=${S0_BOTH.l2} cm`, line3: `F₂l₂ = 2.0×${S0_BOTH.l2} = ${S0_BOTH.M2.toFixed(1)} N·cm` },
    ]
    rows.forEach((r, i) => {
      const yy = PY + 50 + i * 64
      cleanBox(ctx, PX + 12, yy, PW - 24, 58, { fill: '#FAFCFE', stroke: '#DDE5ED', r: 8 })
      ctx.fillStyle = r.c
      rr(ctx, PX + 12, yy + 8, 4, 42, 2)
      ctx.fill()
      cleanTxt2(ctx, r.side, PX + 26, yy + 14, { color: r.c, fs: 10.6, weight: 800, align: 'left' })
      cleanTxt2(ctx, r.line2, PX + 26, yy + 32, { color: '#263238', fs: 11.4, weight: 800, align: 'left', font: MONO })
      cleanTxt2(ctx, r.line3, PX + 26, yy + 48, { color: r.c, fs: 10.4, weight: 800, align: 'left', font: MONO })
    })
    cleanBox(ctx, PX + 12, PY + 182, PW - 24, 34, { fill: '#E8F5E9', stroke: '#A5D6A7', r: 8 })
    cleanFitTxt2(ctx, 'F₁l₁ = F₂l₂ = 10 N·cm ✓', PX + PW / 2, PY + 199, PW - 36, { color: '#1B5E20', fs: 13.4, weight: 900, align: 'center', font: MONO, minFs: 11 })
    cleanBox(ctx, PX + 12, PY + 222, PW - 24, 42, { fill: '#FFF8E1', stroke: '#FFE082', r: 8 })
    cleanTxt2(ctx, '⚠ 挂钩码后不再调平衡螺母', PX + 22, PY + 236, { color: '#6A4A12', fs: 10.4, weight: 800, align: 'left' })
    cleanTxt2(ctx, '只改钩码个数或悬挂位置', PX + 22, PY + 252, { color: '#6A4A12', fs: 10.4, weight: 700, align: 'left' })
  }
}

/* ---------------- clean ② 四组钩码数据 ---------------- */
function drawCleanStep1(ctx, t) {
  const { v } = step1View(t)
  cleanLever(ctx, { ...v, badge: '' })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanFitTxt2(ctx, '② 四组数据（0.5 N/个 · 5 cm/格）', PX + 12, PY + 16, PW - 24, { fs: 11.4, weight: 800, color: '#263238', align: 'left', minFs: 10.4 })

  const cols = ['次数', 'F₁/N', 'l₁/cm', 'F₁l₁', 'F₂/N', 'l₂/cm', 'F₂l₂']
  const widths = [34, 38, 38, 42, 38, 38, 42]
  const xs = []
  let cx0 = PX + (PW - 270) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  cleanBox(ctx, PX + 10, PY + 28, PW - 20, 20, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 6 })
  cols.forEach((c, i) => cleanTxt2(ctx, c, xs[i], PY + 38.5, { color: '#546E7A', fs: 10.0, weight: 800, align: 'center', font: MONO }))

  const idx = Math.min(TRIALS.length - 1, Math.floor(t / S1_SD))
  TRIALS.forEach((tr, r) => {
    const rr0 = leverState(tr)
    const y = PY + 62 + r * 25
    const done = t >= r * S1_SD + S1_SETTLE
    const cur = r === idx && t < TRIALS.length * S1_SD
    if (cur) cleanBox(ctx, PX + 10, y - 10, PW - 20, 21, { fill: '#FFF3E0', stroke: '#FFCC80', r: 6, lw: 1.1 })
    const cText = done ? '#263238' : '#B0BEC5'
    const cHi = done ? (r === idx ? C_ORANGE : C_TEAL) : '#B0BEC5'
    const vals = done
      ? [`#${r + 1}`, rr0.F1.toFixed(1), String(rr0.l1), rr0.M1.toFixed(1), rr0.F2.toFixed(1), String(rr0.l2), rr0.M2.toFixed(1)]
      : [`#${r + 1}`, '…', '…', '…', '…', '…', '…']
    vals.forEach((s, i) => {
      const isProd = i === 3 || i === 6
      cleanTxt2(ctx, s, xs[i], y + 0.5, { color: isProd ? cHi : cText, fs: isProd ? 10.8 : 10.2, weight: isProd ? 800 : 700, align: 'center', font: MONO })
    })
  })

  const allDone = t >= (TRIALS.length - 1) * S1_SD + S1_SETTLE
  const yBox = PY + 160
  if (allDone) {
    cleanBox(ctx, PX + 12, yBox, PW - 24, 104, { fill: '#E8F5E9', stroke: '#A5D6A7', r: 8 })
    cleanTxt2(ctx, '观察四组数据：', PX + 22, yBox + 15, { color: '#1B5E20', fs: 10.8, weight: 800, align: 'left' })
    cleanTxt2(ctx, 'F₁l₁：10 → 15 → 7.5 → 20 N·cm', PX + 22, yBox + 33, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left' })
    cleanTxt2(ctx, 'F₂l₂：10 → 15 → 7.5 → 20 N·cm', PX + 22, yBox + 50, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left' })
    cleanTxt2(ctx, '每组都相等 ✓', PX + 22, yBox + 67, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left' })
    cleanFitTxt2(ctx, 'F₁l₁ = F₂l₂', PX + PW / 2, yBox + 89, PW - 40, { color: '#1B5E20', fs: 14.4, weight: 900, align: 'center', font: MONO, minFs: 12 })
  } else {
    cleanBox(ctx, PX + 12, yBox, PW - 24, 104, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    cleanTxt2(ctx, '每做完一组，算一算：', PX + 22, yBox + 17, { color: '#37474F', fs: 10.8, weight: 800, align: 'left' })
    let yy = cleanPara(ctx, '动力×动力臂与阻力×阻力臂各是多少？它们相等吗？', PX + 22, yBox + 38, PW - 44, { fs: 10.4, color: '#546E7A', lh: 14.5 })
    cleanPara(ctx, '换不同的钩码个数、不同的悬挂位置再做下一组。', PX + 22, yy + 9, PW - 44, { fs: 10.4, color: '#78909C', lh: 14.5 })
  }
}

/* ---------------- clean ③ 弹簧测力计斜拉 ---------------- */
function drawCleanStep2(ctx, t) {
  const { v, alpha, ss, settled } = step2View(t)
  cleanLever(ctx, { ...v, badge: '' })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanFitTxt2(ctx, '③ 测力计斜向下拉（右侧第 3 格）', PX + 12, PY + 16, PW - 24, { fs: 11.4, weight: 800, color: '#263238', align: 'left', minFs: 10.4 })

  cleanBox(ctx, PX + 12, PY + 28, PW - 24, 36, { fill: '#FFF3E0', stroke: '#FFCC80', r: 8 })
  cleanFitTxt2(ctx, '左侧固定：4 个@3 格 → F₁=2.0 N，l₁=15 cm', PX + 22, PY + 42, PW - 44, { color: '#8D4E00', fs: 10.4, weight: 700, align: 'left', minFs: 10.2 })
  cleanFitTxt2(ctx, `F₁l₁ = 2.0×15 = ${S2_M1.toFixed(0)} N·cm（右侧测 F₂、l₂′）`, PX + 22, PY + 57, PW - 44, { color: '#8D4E00', fs: 10.4, weight: 800, align: 'left', minFs: 10.2 })

  const bw = (PW - 36) / 3
  const bgy = PY + 72
  const live = [
    { k: '倾角 α', v: settled ? `${alpha}°` : '—', c: C_PURPLE },
    { k: '力臂 l₂′', v: settled ? `${ss.l2Eff.toFixed(1)} cm` : '—', c: C_TEAL },
    { k: '示数 F₂', v: settled ? `${ss.F2.toFixed(2)} N` : '—', c: C_RED },
  ]
  live.forEach((b, i) => {
    const bx = PX + 12 + i * (bw + 6)
    cleanBox(ctx, bx, bgy, bw, 42, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    cleanTxt2(ctx, b.k, bx + bw / 2, bgy + 13, { color: '#78909C', fs: 10.0, weight: 800 })
    cleanFitTxt2(ctx, b.v, bx + bw / 2, bgy + 30, bw - 8, { color: settled ? b.c : '#B0BEC5', fs: i === 2 ? 14 : 12.4, weight: 900, align: 'center', font: MONO, minFs: 10.4 })
  })

  const cols = ['α', 'l₂′ = l₂·cos α', '示数 F₂', 'F₂×l₂′']
  const widths = [34, 88, 66, 74]
  const xs = []
  let cx0 = PX + (PW - 262) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  cleanBox(ctx, PX + 10, PY + 122, PW - 20, 18, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 5 })
  cols.forEach((c, i) => cleanTxt2(ctx, c, xs[i], PY + 131.5, { color: '#546E7A', fs: 9.8, weight: 800, align: 'center' }))

  let activeRow = -1
  SNAP.forEach((row, i) => { if (t >= row.t) activeRow = i })
  SNAP.forEach((row, i) => {
    const y = PY + 154 + i * 20
    const lit = t >= row.t
    if (i === activeRow) cleanBox(ctx, PX + 10, y - 9.5, PW - 20, 19, { fill: '#FFF3E0', stroke: '#FFCC80', r: 5, lw: 1.1 })
    const cTxt = lit ? '#263238' : '#B0BEC5'
    const vals = lit
      ? [`${row.a}°`, `${row.l2.toFixed(1)} cm`, `${row.F.toFixed(2)} N`, `${row.M.toFixed(1)} N·cm`]
      : ['…', '…', '…', '…']
    vals.forEach((s, j) => cleanTxt2(ctx, s, xs[j], y + 0.5, {
      color: j === 2 && lit ? C_RED : cTxt, fs: j === 3 ? 9.8 : 10.2, weight: j === 2 ? 800 : 700, align: 'center', font: j === 0 ? CLEAN_FONT : MONO,
    }))
  })

  const yBox = PY + 234
  if (t >= S2_T1) {
    cleanBox(ctx, PX + 12, yBox, PW - 24, 30, { fill: '#E8F5E9', stroke: '#A5D6A7', r: 8 })
    cleanFitTxt2(ctx, 'α↑ → l₂′↓ → F₂↑；F₂×l₂′ 恒 = 30 N·cm', PX + PW / 2, yBox + 15.5, PW - 36, { color: '#1B5E20', fs: 10.8, weight: 800, minFs: 10.2 })
  } else {
    cleanBox(ctx, PX + 12, yBox, PW - 24, 30, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    cleanFitTxt2(ctx, '观察：斜拉后 l₂′ 怎么变？示数 F₂ 怎么变？', PX + PW / 2, yBox + 15.5, PW - 36, { color: '#546E7A', fs: 10.6, weight: 700, minFs: 10.2 })
  }
}

/* ---------------- clean ④ 易错辨析 ---------------- */
function drawCleanStep3(ctx, t) {
  const { idx, card: c3 } = step3View(t)
  const base = c3.scene
  cleanLever(ctx, { ...base, badge: '', badgeColor: undefined })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '④ 易错辨析（答案常显 · 当前高亮）', PX + 12, PY + 16, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })

  const items = [
    { tag: 'A 力臂', q: '力臂 = 支点到作用点的距离？', ans: '✗ 错：力臂是支点到作用线的垂线段', key: '斜拉 l′=l·cos α 变短 → 示数变大', c: C_ORANGE },
    { tag: 'B 加钩码', q: '两边各加 1 个钩码，仍平衡？', ans: '✗ 错：左 1.5×15=22.5 > 右 2.0×10=20', key: '乘积大的左端下沉 ↓', c: C_RED },
    { tag: 'C 多组实验', q: '只做 1 组数据就够了吗？', ans: '✗ 错：要多改变力和力臂做几次', key: '目的：避免偶然性，结论有普遍性', c: C_BLUE },
  ]
  items.forEach((it, i) => {
    const top = PY + 28 + i * 80
    const on = i === idx
    cleanBox(ctx, PX + 12, top, PW - 24, 74, { fill: on ? '#FFF8E1' : '#FAFCFE', stroke: on ? '#FB8C00' : '#E3EAF2', lw: on ? 1.8 : 1.1, r: 9 })
    cleanFitTxt2(ctx, it.tag, PX + 22, top + 16, 58, { color: it.c, fs: 10.4, weight: 800, align: 'left', minFs: 10.2 })
    cleanFitTxt2(ctx, it.q, PX + 86, top + 16, PW - 110, { color: '#263238', fs: 10.4, weight: 800, align: 'left', minFs: 10.2 })
    cleanFitTxt2(ctx, it.ans, PX + 22, top + 36, PW - 44, { color: '#B71C1C', fs: 10.4, weight: 800, align: 'left', minFs: 10.2 })
    cleanFitTxt2(ctx, it.key, PX + 22, top + 55, PW - 44, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left', minFs: 10.2 })
  })
}

function drawCleanScene(ctx, step, t) {
  if (step === 0) drawCleanStep0(ctx, t)
  else if (step === 1) drawCleanStep1(ctx, t)
  else if (step === 2) drawCleanStep2(ctx, t)
  else drawCleanStep3(ctx, t)
  const [status, tone] = cleanStatus(step, t)
  drawCleanTop2(ctx, CLEAN_TITLES[step], status, tone)
  drawCleanStats(ctx, cleanLive(step, t))
  drawCleanSummary2(ctx, CLEAN_FOOT[step])
}

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  return { done }
}

/* ================================================================== */
export default function LeverBalanceScene() {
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
  const compactRef = useRef(compact)
  compactRef.current = compact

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
      if (cleanRef.current) drawCleanScene(ctx, s.step, s.t)
      else drawScene(ctx, s.step, s.t, now / 1000, compactRef.current)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = cleanRef.current
        ? `${s.step}|${st.done ? 1 : 0}|${s.run ? Math.floor(s.t * 24) : Math.floor(s.t * 4)}`
        : s.step === 2
          ? `${s.step}|${st.done ? 1 : 0}|${step2View(s.t).alpha}`
          : `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 4)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        // 第③步斜拉时倾角逐度变化：同步刷新右侧栏，保证与画布/面板同一帧、同一组读数
        if (s.step === 2) flushSync(bump)
        else bump()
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
    '▶ 演示：调平衡螺母 → 水平平衡 → 读力臂',
    '▶ 演示：四组钩码数据，算一算 F₁l₁ 与 F₂l₂',
    '▶ 演示：测力计竖直拉 → 斜拉，示数怎么变',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：调平衡螺母、挂钩码、读力臂…',
    '正在演示：四组钩码逐组落账…',
    '正在演示：测力计从 0° 斜拉到 60°…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：调水平读力臂',
    '▶ 演示：四组钩码数据',
    '▶ 演示：测力计斜拉',
    '▶ 演示：三个易错点',
  ]
  const CLEAN_RUN = [
    '正在演示：调螺母、挂钩码…',
    '正在演示：四组逐组落账…',
    '正在演示：竖直拉到 60°…',
    '正在演示：逐一辨析…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]
  const liveItemsClean = cleanLive(step, s.t)

  // 侧栏实时读数（与画布同一节拍，未测到显示「—」）
  const v0 = step0View(s.t)
  const v1 = step1View(s.t)
  const v2 = step2View(s.t)
  const v3 = step3View(s.t)

  let liveItems
  if (step === 0) {
    const stateTxt = s.t < 0.7 ? '倾斜静止（左端下沉）' : s.t < 2.2 ? '调平衡螺母…' : s.t < 2.5 ? '水平平衡 ✓' : s.t < 3.1 ? '左端下沉' : s.t < 3.5 ? '挂右侧钩码…' : '水平平衡 ✓'
    const stateCol = (s.t >= 2.2 && s.t < 2.5) || s.t >= 3.5 ? C_GREEN : C_ORANGE
    liveItems = [
      ['杠杆状态', stateTxt, stateCol],
      ['F₁ / l₁', v0.settled ? '1.0 N / 10 cm' : '—', C_RED],
      ['F₂ / l₂', v0.settled ? '2.0 N / 5 cm' : '—', C_BLUE],
    ]
  } else if (step === 1) {
    const tr = v1.tr
    liveItems = [
      ['当前组', v1.settled ? `${v1.idx + 1}/${TRIALS.length} · 左 ${tr.n1}个@${tr.k1}格 ↔ 右 ${tr.n2}个@${tr.k2}格` : `${v1.idx + 1}/${TRIALS.length} · 挂钩码中…`, C_BLUE],
      ['F₁l₁', v1.settled ? `${v1.lsBoth.M1.toFixed(1)} N·cm` : '—', C_ORANGE],
      ['F₂l₂', v1.settled ? `${v1.lsBoth.M2.toFixed(1)} N·cm` : '—', C_TEAL],
    ]
  } else if (step === 2) {
    liveItems = [
      ['倾角 α', s.t >= 1.4 ? `${v2.alpha}°` : '—', C_PURPLE],
      ['力臂 l₂′ = l₂·cos α', s.t >= 1.4 ? `${v2.ss.l2Eff.toFixed(1)} cm` : '—', C_TEAL],
      ['示数 F₂', s.t >= 1.4 ? `${v2.ss.F2.toFixed(2)} N` : '—', C_RED],
    ]
  } else {
    const keys = ['l′ = l·cos α（变短）', '22.5 > 20 → 左端下沉', '避免偶然性、更具普遍性']
    liveItems = [
      ['当前误区', ['A · 力臂的定义', 'B · 各加 1 个钩码', 'C · 只做一组'][v3.idx], C_BLUE],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? C_RED : C_ORANGE],
      ['关键', v3.reveal ? keys[v3.idx] : '—', C_GREEN],
    ]
  }

  const footNote = compact
    ? '口径：g = 10 N/kg · 钩码 0.5 N/个 · 每格 5 cm · 测力计 0–5 N'
    : '口径：g = 10 N/kg；每个钩码 50 g → 0.5 N；杠杆尺两侧各 5 格、每格 5 cm；左侧 = 动力 F₁ / 动力臂 l₁，右侧 = 阻力 F₂ / 阻力臂 l₂；力臂 = 支点到力的作用线的距离（钩码竖直拉、杠杆水平时即支点到挂点的水平距离）；测力计量程 0–5 N、分度 0.2 N。'
  const title = '探究杠杆平衡条件'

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
        <NbLeverBalanceLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{cleanLandscape ? '⚖️ 探究杠杆平衡条件' : compact ? '探究杠杆平衡条件' : '⚖️ 探究杠杆平衡条件（F₁l₁ = F₂l₂）'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '调水平 · 四组数据 · 斜拉 · 易错辨析' : '调水平读力臂 + 四组钩码数据 + 测力计斜拉 + 易错辨析'}</div>}
              </div>
              <span style={styles.badge}>九年级</span>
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
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 10 : 11, whiteSpace: cleanLandscape || compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</b>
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