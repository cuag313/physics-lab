/**
 * PulleyEfficiencyScene.jsx — 测量滑轮组的机械效率（力学第 12 项 · 八年级下）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示
 *     ① 数绳段 n（n=3：固定端系动滑轮上端挂钩、自由端向上拉，3 段承重绳依次亮；n=2：固定端系定滑轮框架下钩，2 段承重绳 + 自由端 ✗；对照 s = 3h / 2h）
 *     ② 测物重 G → 竖直匀速拉 → 运动中读 F（n=3、2 个钩码 G=1.0 N、G动=0.5 N、h=5 cm：F=0.6 N、s=15 cm、W有 0.05 J、W总 0.09 J、η=55.6%）
 *     ③ 变量扫描 5 组（同一滑轮组改物重：1.0→2.0→3.0 N，η 55.6%→66.7%→71.4%；同一物重改动滑轮重：0.5→1.0→1.5 N，η 66.7%→55.6%→47.6%）
 *     ④ 易错辨析（n 不是滑轮个数 / 匀速运动中读数 / η < 100% 且与 h 无关）
 *     · 对标抖音同知识点实验视频：先出钩子问题 → 演示 → 读数 → 结论
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbPulleyLab（写实实验台：6 件装配 + 绕法 n / 钩码 / 动滑轮重可调 + 竖直匀速拉动 + 记录 + 结论闸门）
 * 口径全部来自 pulleyModel.js；画法来自 pulleyRig.js（与 Tab2 共用同一套 NB 同款器材，设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbPulleyLab from './NbPulleyLab'
import { pulleyState, fmtN, fmtCm, fmtJ, fmtPct } from './pulleyModel'
import { drawPulleyRoom, drawPulleyScene, PULLEY_LIFT_PX } from './pulleyRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480

/* Tab1 画布：把器材场景（设计坐标 720×480）缩放/平移到左侧，右侧 310 px 放读数/表格面板
 * 缩放 0.8、纵向平移 46：铁架台底座（设计 y 195–218）正好落在木台台面（设计 y 214）上 */
const SCENE_K = 0.8
const SCENE_TX = -105
const SCENE_TY = 46

const COL = {
  orange: '#E65100',
  orangeLt: '#FB8C00',
  blue: '#1565C0',
  teal: '#00897B',
  green: '#2E7D32',
  greenDk: '#1B5E20',
  purple: '#6A1B9A',
  red: '#C62828',
  redDk: '#B71C1C',
}

/* ---------------- 步骤① 数绳段 n ---------------- */
const S0_T1 = 2.5 // 切到 n=2
const S0_T2 = 4.6 // 对照总结

/* ---------------- 步骤② 测 G、匀速拉、读 F ---------------- */
const S1_CFG = { n: 3, gh: 2, gm: 0.5, hCm: 5 }
const S1_ST = pulleyState(S1_CFG)
const S1_WEIGH = 1.6 // 测物重结束
const S1_PULL0 = 2.4 // 开始匀速拉
const S1_PULL1 = 6.0 // 拉到 5 cm
const S1_F = 4.6 // 运动中读 F
const S1_ROWS = [0.3, S1_F, 6.4, 7.4, 8.6, 9.4] // 面板逐项落账
const DUR1 = 10.4

/* ---------------- 步骤③ 变量扫描 ---------------- */
const S2_SD = 2.1
const S2_PULL = 0.95 // 每行匀速拉动用时
const S2_LAND = 1.15 // 该行落账时刻
const SCAN = [
  { gh: 2, gm: 0.5 }, { gh: 4, gm: 0.5 }, { gh: 6, gm: 0.5 },
  { gh: 4, gm: 1.0 }, { gh: 4, gm: 1.5 },
].map((c, i) => ({ ...c, i, st: pulleyState({ n: 3, gh: c.gh, gm: c.gm, hCm: 5 }) }))
const S2_ALL = SCAN.length * S2_SD - 0.7
const DUR = [7.0, DUR1, SCAN.length * S2_SD, 6.9]

/* ---------------- 步骤④ 易错辨析 ---------------- */
const S3_SD = 2.3
const S3 = [
  {
    tag: '误区 A', short: 'A',
    q: 'n 就是滑轮的个数？一定一动 n 一定是 2？',
    ans: ['✗ 这个说法不对。', 'n 是与动滑轮相连的承重绳段数，与滑轮个数无关。'],
    calc: '固定端系动滑轮上端挂钩 → n = 3（s = 3h）\n固定端系定滑轮框架下钩 → n = 2（s = 2h）\n本步：n = 3，h = 5 cm → s = 15 cm。',
    tip: '数 n 只看动滑轮这一侧：固定端连着动滑轮也算 1 段',
    scene: { n: 3, gh: 2, gm: 0.5, liftPx: 0, hl: { k: 3, freeX: false }, annot: false, liftMarks: false },
    badge: 'n = 3：与动滑轮相连的绳子有 3 段', badgeTone: 'good',
  },
  {
    tag: '误区 B', short: 'B',
    q: '让测力计停稳了再读，比匀速拉动时读更准？',
    ans: ['✗ 这个说法不对。', '要竖直匀速拉动、在匀速运动中读数（示数稳定）。'],
    calc: '匀速：钩码与动滑轮受力平衡，示数稳定 = 绳的拉力\n本组 n = 3、G = 1.0 N、G动 = 0.5 N → F = 0.6 N\n加速拉示数偏大；减速或停下示数偏小、不稳定。',
    tip: '必须「竖直、匀速、运动中」读 F 示数',
    scene: { n: 3, gh: 2, gm: 0.5, liftPx: 14, hl: null, annot: true, liftMarks: false },
    badge: '竖直匀速拉动中读数 F = 0.6 N', badgeTone: 'calc',
  },
  {
    tag: '误区 C', short: 'C',
    q: '机械效率能超过 100%？与提升高度有关？',
    ans: ['✗ 这个说法不对。', 'W总 > W有 → η < 100%；同一滑轮组同一物重，η 与 h 无关。'],
    calc: '同一滑轮组（n = 3，G = 1.0 N，G动 = 0.5 N）\nh：5 cm → 10 cm：W有 0.05 → 0.10 J\nW总 0.09 → 0.18 J，η 仍为 55.6%（s 仍 = 3h）。',
    tip: 'η < 100%；同一滑轮组同一物重，h 变 η 不变',
    scene: { n: 3, gh: 2, gm: 0.5, liftPx: PULLEY_LIFT_PX, hl: null, annot: true, liftMarks: true },
    badge: 'η = 55.6% < 100% · 与 h 无关', badgeTone: 'good',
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
  purpose: '学会组装滑轮组，测出**拉力 F** 与距离，算出滑轮组的**机械效率**，并找出**影响机械效率的因素**。',
  principle: '**原理**：η = W有/W总 × 100% = **Gh/(Fs)** × 100% = **G/(nF)** × 100%。\n**有用功** W有 = Gh（提升钩码做的功）；**总功** W总 = Fs（拉力做的功）；**s = nh**，n 是**与动滑轮相连**的绳子段数。\n**额外功** W额 = W总 − W有 = G动h + 克服摩擦做的功，所以 η 总小于 100%。',
  apparatus: '**铁架台**（横梁挂定滑轮、夹刻度尺）、**定滑轮**与**动滑轮**各 1 个、**细绳**、**钩码**（每个 50 g = **0.5 N**）、**弹簧测力计**（0–5 N，分度 0.2 N）、**刻度尺**（0–30 cm）。',
}

const STEPS = [
  { short: '① 数绳段 n', name: '数承重绳段数' },
  { short: '② 测 G·读 F', name: '匀速拉动测机械效率' },
  { short: '③ 变量扫描', name: '物重与动滑轮重' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 数绳段 n：几段绳子在提动滑轮和重物？',
  '② 测 G、匀速拉、读 F：n = 3 的机械效率是多少？',
  '③ 变量扫描：物重、动滑轮重怎样影响 η？',
  '④ 易错辨析：绳段数、匀速读数、效率上限',
]
const RIGHT_TIP = ['八年级下 · 滑轮组机械效率', 's = n·h · η = Gh/(Fs)', 'n = 3 · h = 5 cm', '3 个常见错误说法']

const STEP_GUIDE = [
  [
    '认一认滑轮组：上面是**定滑轮**（不省力、只改变拉力方向），下面是**动滑轮**。',
    '数**承重绳**：只数与**动滑轮**相连的绳子段数，固定端系在动滑轮上端挂钩、自由端向上拉 → **n = 3**。',
    '若固定端系在定滑轮框架下钩、自由端向下拉 → **n = 2**；两种情况都满足 **s = nh**。',
  ],
  [
    '测物重：弹簧测力计竖直挂着 2 个钩码，静止时读 **G = 1.0 N**。',
    '按 n = 3 绕好，记下钩码底端和绳端的初始位置（刻度尺 0 刻度处）。',
    '**竖直向上匀速**拉动，在运动中读 **F = 0.6 N**；钩码上升 h = 5.0 cm，绳端上移 s = 15.0 cm。',
  ],
  [
    '同一滑轮组（n = 3、G动 = 0.5 N），依次增挂钩码：G = 1.0 → 2.0 → 3.0 N。',
    '每次匀速拉动、读 F、量 h 与 s，算出 W有、W总 和 **η**。',
    '再保持 G = 2.0 N 不变，换用 G动 = 1.0 N、1.5 N 的动滑轮重复实验。',
  ],
  [
    '误区 A：n 是与**动滑轮相连**的绳子段数（n = 3 时 s = 3h），不是滑轮的个数。',
    '误区 B：测力计要在**竖直匀速拉动中**读数，不能停下再读（加速拉示数偏大）。',
    '误区 C：W总 > W有 → **η < 100%**；同一滑轮组提升同一物重，η 与 h 无关，s 仍 = nh。',
  ],
]

const STEP_NOTES = [
  [
    '**承重绳**只看动滑轮这一侧：固定端连着动滑轮也算 1 段。',
    '绕过定滑轮后向下的自由端（n = 2）**不承担**动滑轮和重物，不能算进 n。',
    '不计动滑轮重、绳重和摩擦才 F = G/n；实际 F 更大。',
  ],
  [
    '⚠ 测力计使用前要**观察量程和分度值**并校零（0–5 N，分度 0.2 N）。',
    '必须**竖直匀速**拉动，在**运动过程中**读数（加速、减速示数都不准）。',
    'h 与 s 从**同一段匀速运动**中量出；s = nh（n = 3 时 s = 3h）。',
  ],
  [
    '比较 η 要**控制变量**：比物重时 n 与 G动 不变；比 G动 时钩码个数不变。',
    '机械效率**不是求平均值**；每次由 η = W有/W总 = Gh/(Fs) 直接算出。',
    '额外功 = 克服动滑轮重 + 克服摩擦做的功，所以 η 总小于 100%。',
  ],
  [
    's 与 h 必须对应**同一过程**；n 数错则 s = nh 全错（本组 s = 3h = 15 cm）。',
    '自由端向上拉（n = 3）或向下拉（n = 2）都要**匀速**、沿竖直方向。',
    '动滑轮越重、摩擦越大，额外功越多，机械效率越低。',
  ],
]

const CONCLUSION = [
  'n = **与动滑轮相连**的绳子段数：固定端系动滑轮上端挂钩 → **n = 3**；系定滑轮框架下钩 → **n = 2**。\n无论哪种绕法都满足 **s = n·h**（h 变时 s 随之成 n 倍变化）。',
  '竖直**匀速**拉动中读 F：η = W有/W总 = **Gh/(Fs) = G/(nF)**。\n本组：W有 = 1.0×0.05 = **0.05 J**，W总 = 0.6×0.15 = **0.09 J** → **η = 55.6%**。',
  '同一滑轮组：**物重越大，η 越高**（55.6% → 66.7% → 71.4%）。\n提升同一物重：**动滑轮越重，η 越低**（66.7% → 55.6% → 47.6%）。',
  '**n 只数与动滑轮相连的绳子**；**竖直匀速拉动中**读示数；**η < 100%**；\n同一滑轮组提升同一物重，η 与 h 无关（s = nh 仍成立）。',
]

const HANDS_ON = {
  goal: '在写实实验台上自己动手测量滑轮组的机械效率：六件器材装配完成后，可改绕法（n = 3 向上拉 / n = 2 向下拉）、钩码个数（1–6 个，G = 0.5–3.0 N）、动滑轮重（G动 = 0.5 / 1.0 / 1.5 N）；点「▶ 竖直匀速拉动」让钩码匀速上升 h = 5 cm（绳端移动 s = n·h），在匀速运动中读 F 示数，拉完后记录数据；≥3 组且既有物重对比又有动滑轮重对比后得出结论',
  apparatus: [
    '铁架台：铸铁底座 + 银色立杆 + 横梁（横梁下夹环挂定滑轮，右端钳口夹刻度尺）',
    '定滑轮（挂横梁下）与动滑轮（与定滑轮上下对齐）：Ø 6.0 cm（半径 18 px，PPC = 6 px/cm）',
    '钩码 ×6：每个 50 g → 0.5 N（Ø 2.0 cm × 高 2.0 cm），串挂在动滑轮下端挂钩',
    '弹簧测力计：条形盒 0–5 N（分度 0.2 N），绿色外壳 + 白色刻度窗 + 红色指针；n = 3 时接在自由端上方，n = 2 时接在自由端下方',
    '刻度尺：0–30 cm（6 px/cm 折算 180 px 长、3 cm 宽 18 px），0 刻度在下，夹在横梁右端，量 h 与 s 的初、末位置',
    '细绳：橙色；n = 3 固定端系动滑轮上端挂钩、自由端向上拉；n = 2 固定端系定滑轮框架下钩、自由端向下拉',
  ],
  steps: [
    '按顺序逐件装配 6 件器材：铁架台 → 定滑轮 → 动滑轮 → 钩码 ×6 → 弹簧测力计 → 刻度尺（点器材卡或「▶ 装 下一件」）',
    '选绕法：「3 段 · 向上拉」或「2 段 · 向下拉」——看绳子固定端系在哪里、几段绳子在提动滑轮',
    '调条件：「− 少 1 个 / ＋ 多 1 个」改钩码（G = 0.5–3.0 N）；「0.5 N / 1.0 N / 1.5 N」换动滑轮',
    '点「▶ 竖直匀速拉动」：钩码升至刻度尺 5 cm，绳端移动 s = n×5 cm，边拉边读 F；拉完后显示 4 张读数卡（G / F / h 与 s / η）',
    '点「✓ 记录这组数据」（同条件不重复记，未拉完不能记录）；点「↺ 放下重物」回到起点再改条件；≥3 组且物重对比 ✓、动滑轮重对比 ✓ 后点「✓ 得出结论」',
  ],
  note: '口径（g = 10 N/kg）：每个钩码 50 g → 0.5 N；n = 与动滑轮（框架/挂钩）相连、承担动滑轮和重物的绳子段数——固定端系动滑轮上端挂钩 → n = 3；固定端系定滑轮框架下钩 → n = 2。不计动滑轮重、绳重和摩擦时 F理 = (G + G动)/n；本模型绳重与摩擦按理想拉力的 20% 等效计入：F = (G + G动)/n × 1.2，读数落在 0.1 N 估读格上（测力计 0–5 N、分度 0.2 N）。每次竖直匀速拉动 h = 5 cm，s = n·h；W有 = Gh，W总 = Fs，η = W有/W总 = Gh/(Fs) = G/(nF) < 100%。器材外形先对照 NB「测量滑轮组的机械效率」实验页与 Chapter 页同款器材（深灰底、木台、橙色绳、黄芯滑轮）折算（PPC = 6 px/cm），与 Tab1 同一套画法。',
}

/* ---------------- 辅助 ---------------- */
function clamp(v, a = 0, b = 1) { return Math.max(a, Math.min(b, v)) }
function easeInOut(p) { return p < 0.5 ? 2 * p * p : 1 - 2 * (1 - p) * (1 - p) }
function fillBg(ctx, color = '#F4F7FA') { ctx.fillStyle = color; ctx.fillRect(-360, -240, 720, 480) }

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
function paragraph(ctx, text, x, y, maxW, { fs = 10.6, color = '#455A64', weight = 700, lh = 17, align = 'left' } = {}) {
  const lines = wrapLines(ctx, text, maxW, fs, weight)
  lines.forEach((ln, i) => txt(ctx, ln, x, y + i * lh, { color, fs, weight, baseline: 'middle', align }))
  return y + lines.length * lh
}

/* 画缩放后的滑轮组场景（左侧） */
function drawPulley(ctx, v, o) {
  ctx.save()
  ctx.translate(SCENE_TX, SCENE_TY)
  ctx.scale(SCENE_K, SCENE_K)
  drawPulleyScene(ctx, v, o || {})
  ctx.restore()
}

/* 场景左上角徽标（画布坐标，避开右侧面板与测力计） */
function sceneBadge(ctx, text, tone = 'good') {
  const map = {
    good: { bg: 'rgba(232,245,233,0.98)', stroke: '#66BB6A', color: '#1B5E20' },
    calc: { bg: 'rgba(227,242,253,0.98)', stroke: '#64B5F6', color: '#0D47A1' },
    warn: { bg: 'rgba(255,243,224,0.98)', stroke: '#FFB74D', color: '#BF360C' },
    info: { bg: 'rgba(255,248,225,0.98)', stroke: '#FFD54F', color: '#6A4A12' },
  }
  const t = map[tone] || map.good
  tagC(ctx, -238, -134, text, { bg: t.bg, stroke: t.stroke, color: t.color, fs: 9.6, h: 21, weight: 800 })
}

/* ================================================================== */
/* 步骤视图                                                            */
/* ================================================================== */
function step0View(t) {
  if (t < S0_T1) {
    const k = t < 0.6 ? 0 : t < 1.1 ? 1 : t < 1.6 ? 2 : 3
    const phase = t < 0.6 ? 0 : t < 1.6 ? 1 : 2
    return { n: 3, k, freeX: false, phase, t }
  }
  if (t < S0_T2) {
    const k = t < 2.6 ? 0 : t < 3.2 ? 1 : 2
    const freeX = t >= 3.6
    const phase = t < 2.6 ? 0 : t < 3.6 ? 3 : 4
    return { n: 2, k, freeX, phase, t }
  }
  return { n: 2, k: 2, freeX: true, phase: 5, t }
}

function step1View(t) {
  const lift = t < S1_PULL0 ? 0 : t >= S1_PULL1 ? 1 : (t - S1_PULL0) / (S1_PULL1 - S1_PULL0)
  return {
    st: S1_ST,
    lift,
    weigh: t < S1_WEIGH,
    lifting: t >= S1_PULL0 && t < S1_PULL1,
    settled: t >= S1_PULL1,
  }
}

function step2View(t) {
  const idx = Math.min(SCAN.length - 1, Math.floor(t / S2_SD))
  const lt = t - idx * S2_SD
  const row = SCAN[idx]
  const pulling = lt < S2_PULL
  const lift = pulling ? easeInOut(clamp(lt / S2_PULL)) : 1
  const landed = lt >= S2_LAND
  const allDone = t >= S2_ALL
  return { idx, lt, row, st: row.st, pulling, lift, landed, allDone }
}

function step3View(t) {
  const idx = Math.min(S3.length - 1, Math.floor(t / S3_SD))
  const lt = t - idx * S3_SD
  const c3 = S3[idx]
  const reveal = lt >= 0.8
  return { idx, lt, card: c3, reveal }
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

const PANEL = { PX: 26, PY: -158, PW: 310, PH: 346 }
function panelCard(ctx) {
  const { PX, PY, PW, PH } = PANEL
  card(ctx, PX, PY, PW, PH, { r: 12, fill: 'rgba(255,255,255,0.97)' })
  return PANEL
}
function box(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E3EAF2', lw = 1.2, r = 9 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}

/* ---------------- ① 数绳段 n ---------------- */
function drawStep0(ctx, t) {
  const view = step0View(t)
  const liftPx = 0
  drawPulley(ctx, { n: view.n, gh: 2, gm: 0.5, liftPx, F: view.n === 3 ? pulleyState({ n: 3, gh: 2, gm: 0.5 }).F : pulleyState({ n: 2, gh: 2, gm: 0.5 }).F },
    { hl: { k: view.k, freeX: view.freeX } })

  /* 场景徽标 */
  if (t < 0.6) sceneBadge(ctx, '🤔 几段绳子在提动滑轮和重物？', 'info')
  else if (view.n === 3 && view.k === 3) sceneBadge(ctx, 'n = 3 ✓ 3 段承重绳（向上拉）', 'good')
  else if (view.n === 3) sceneBadge(ctx, `n = 3？先数到 ${view.k} 段…`, 'warn')
  else if (view.freeX) sceneBadge(ctx, 'n = 2 ✓ 自由端向下拉 · ✗ 不算 n', 'good')
  else if (view.k === 2) sceneBadge(ctx, 'n = 2？自由端那段算不算？', 'warn')
  else sceneBadge(ctx, '换成 n = 2 的绕法，再数一数', 'warn')
  void liftPx

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '① 数绳段 n · 逐段点亮承重绳', PX + 14, PY + 22, { color: '#263238', fs: 11.6, weight: 800 })

  if (t < S0_T2) {
    const is3 = view.n === 3
    const n = view.n
    const k = view.k
    const shown = t >= (is3 ? 0.6 : 2.6)
    // 钩子问题卡
    box(ctx, PX + 12, PY + 36, PW - 24, 50, { fill: '#FFF8E1', stroke: '#FFE082' })
    txt(ctx, '🤔 数一数：几段绳子承担动滑轮和重物？', PX + 22, PY + 54, { color: '#6A4A12', fs: 10.4, weight: 800 })
    const q2 = !shown
      ? (is3 ? '绳子固定端系在动滑轮上端挂钩，自由端向上拉' : '换成 n = 2 的绕法：固定端系在定滑轮框架下钩、向下拉')
      : (is3 ? '固定端、左边下来的那段、自由端，都提着动滑轮吗？' : '固定端、左侧那段算；绕过定滑轮后向下的自由端呢？')
    txt(ctx, q2, PX + 22, PY + 73, { color: '#8D6E63', fs: 9.4, weight: 700 })

    // 大号答案卡
    box(ctx, PX + 12, PY + 94, PW - 24, 58, { fill: k === n ? '#E8F5E9' : '#F8FAFC', stroke: k === n ? '#66BB6A' : '#E3EAF2', lw: 1.4 })
    const bigTxt = k === 0 ? 'n = ？' : k < n ? `n = ${k} … 还没数完` : `n = ${n} ✓`
    txt(ctx, bigTxt, PX + PW / 2, PY + 123, {
      color: k === 0 ? '#90A4AE' : k === n ? COL.greenDk : COL.orangeLt, fs: k === n ? 22 : 17, weight: 900, align: 'center', font: FONT,
    })

    // 三条绳逐条点亮
    const lines3 = [
      ['① 固定端：系在动滑轮上端挂钩 → 直接提着动滑轮 ✓', 0.6],
      ['② 绕过定滑轮后从左边下来的一段 → 提着动滑轮 ✓', 1.1],
      ['③ 自由端（向上拉）→ 也直接提着动滑轮 ✓', 1.6],
    ]
    const lines2 = [
      ['① 固定端：系在定滑轮框架下钩 → 向下绕着动滑轮 ✓', 2.6],
      ['② 动滑轮左侧向上绕回定滑轮的一段 → 提着动滑轮 ✓', 3.2],
      ['③ 绕过定滑轮后向下的自由端 ✗ 不承担动滑轮', 3.6],
    ]
    const lines = is3 ? lines3 : lines2
    lines.forEach(([text, at], i) => {
      const lit = t >= at
      const y = PY + 170 + i * 32
      box(ctx, PX + 12, y - 12, PW - 24, 26, { fill: lit ? '#FAFCFE' : '#F8FAFC', stroke: lit ? '#FFCC80' : '#E3EAF2', r: 7, lw: 1 })
      txt(ctx, lit ? text : `… ${['① 固定端', '② 绕回来的一段', '③ 自由端'][i]}（还没数到）`, PX + 20, y + 1.2, {
        color: lit ? (i === 2 && !is3 ? '#B71C1C' : '#37474F') : '#B0BEC5', fs: 9.3, weight: lit ? 800 : 700,
      })
    })

    // 底部提示
    box(ctx, PX + 12, PY + 272, PW - 24, 62, { fill: '#E3F2FD', stroke: '#90CAF9' })
    if (is3) {
      txt(ctx, '口诀：隔离定滑轮，只看动滑轮这一侧', PX + 22, PY + 290, { color: '#0D47A1', fs: 9.8, weight: 800 })
      txt(ctx, '直接连着动滑轮（框架 / 挂钩）的绳子有几段，n 就是几', PX + 22, PY + 309, { color: '#1565C0', fs: 9.4, weight: 700 })
      txt(ctx, 'n = 3 → 绳端移动距离 s = 3h', PX + 22, PY + 325, { color: '#0D47A1', fs: 9.8, weight: 800, font: FONT })
    } else {
      txt(ctx, '⚠ 自由端这段只「改变拉力方向」，不算 n', PX + 22, PY + 290, { color: '#B71C1C', fs: 9.8, weight: 800 })
      txt(ctx, '承担动滑轮和重物的只有：固定端 + 左侧一段 = 2 段', PX + 22, PY + 309, { color: '#37474F', fs: 9.4, weight: 700 })
      txt(ctx, 'n = 2 → 绳端移动距离 s = 2h', PX + 22, PY + 325, { color: '#00695C', fs: 9.8, weight: 800, font: FONT })
    }
  } else {
    // 对照总结
    const c3 = pulleyState({ n: 3, gh: 2, gm: 0.5 })
    const c2 = pulleyState({ n: 2, gh: 2, gm: 0.5 })
    const cards = [
      { c: COL.orange, bg: '#FFF3E0', st: '#FFCC80', title: 'n = 3 · 自由端向上拉', l1: '固定端系动滑轮上端挂钩', l2: `3 段承重绳 → s = 3h（h = 5 cm → s = 15 cm）`, l3: `G = 1.0 N、G动 = 0.5 N 时 F = ${fmtN(c3.F)}，η = ${fmtPct(c3.eta)}` },
      { c: COL.teal, bg: '#E0F2F1', st: '#80CBC4', title: 'n = 2 · 自由端向下拉', l1: '固定端系定滑轮框架下钩', l2: `2 段承重绳 → s = 2h（h = 5 cm → s = 10 cm）`, l3: `同一滑轮：F = ${fmtN(c2.F)}，η = ${fmtPct(c2.eta)}（与 n = 3 相同）` },
    ]
    cards.forEach((cd, i) => {
      const y = PY + 36 + i * 86
      box(ctx, PX + 12, y, PW - 24, 80, { fill: cd.bg, stroke: cd.st, lw: 1.3 })
      ctx.fillStyle = cd.c
      rr(ctx, PX + 12, y + 8, 4, 64, 2)
      ctx.fill()
      txt(ctx, cd.title, PX + 26, y + 16, { color: cd.c, fs: 11.2, weight: 800 })
      txt(ctx, cd.l1, PX + 26, y + 35, { color: '#455A64', fs: 9.2, weight: 700 })
      txt(ctx, cd.l2, PX + 26, y + 52, { color: '#263238', fs: 9.6, weight: 800 })
      txt(ctx, cd.l3, PX + 26, y + 69, { color: cd.c, fs: 9, weight: 800, font: FONT })
    })
    box(ctx, PX + 12, PY + 212, PW - 24, 48, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, 's = n · h', PX + 76, PY + 237, { color: '#263238', fs: 17.5, weight: 900, align: 'center', font: MONO })
    txt(ctx, 'n = 与动滑轮相连、承担', PX + 208, PY + 227, { color: '#546E7A', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, '动滑轮和重物的绳子段数', PX + 208, PY + 244, { color: '#546E7A', fs: 8.8, weight: 800, align: 'center' })
    box(ctx, PX + 12, PY + 266, PW - 24, 68, { fill: '#E8F5E9', stroke: '#A5D6A7' })
    txt(ctx, '✓ 数绳段 n 的口诀', PX + 22, PY + 281, { color: COL.greenDk, fs: 10, weight: 800 })
    paragraph(ctx, '隔离定滑轮，只看动滑轮这一侧：直接连着动滑轮（框架 / 挂钩）的绳子有几段，n 就是几；与定滑轮个数无关，也不是看自由端朝上还是朝下。', PX + 22, PY + 298, PW - 44, { fs: 9, color: '#2E7D32', lh: 14.2 })
  }
}

/* 面板单行（未亮：灰；亮了：左色条 + 深色字） */
function panelRow(ctx, x, y, w, h, lit, accent, main, sub, mainFs = 10.4, mainFont = FONT) {
  box(ctx, x, y, w, h, { fill: lit ? '#FAFCFE' : '#F8FAFC', stroke: lit ? '#DDE5ED' : '#EEF2F6', r: 8, lw: 1.1 })
  if (lit) {
    ctx.fillStyle = accent
    rr(ctx, x, y + 7, 4, h - 14, 2)
    ctx.fill()
  }
  txt(ctx, lit ? main : '…', x + 12, y + (sub ? h * 0.34 : h / 2 + 0.5), { color: lit ? '#263238' : '#B0BEC5', fs: lit ? mainFs : 12, weight: 800, font: lit ? mainFont : FONT })
  if (sub) txt(ctx, lit ? sub : '', x + 12, y + h * 0.72, { color: '#546E7A', fs: 8.6, weight: 700 })
}

/* ---------------- ② 测 G、匀速拉、读 F ---------------- */
function drawStep1(ctx, t) {
  const v = step1View(t)
  const st = v.st
  const liftPx = v.lift * PULLEY_LIFT_PX
  drawPulley(ctx, { n: 3, gh: 2, gm: 0.5, liftPx, F: st.F, weigh: v.weigh ? 2 : null },
    { annot: t >= S1_PULL0, liftMarks: v.settled })

  if (v.weigh) sceneBadge(ctx, '测物重：2 个钩码 × 0.5 N = 1.0 N', 'calc')
  else if (t < S1_PULL0) sceneBadge(ctx, '记下钩码、绳端的初始位置（0 刻度）', 'info')
  else if (v.lifting) sceneBadge(ctx, '竖直向上匀速拉动 · 运动中读 F = 0.6 N', 'calc')
  else sceneBadge(ctx, '匀速拉动完成 ✓ h = 5.0 cm · s = 15.0 cm', 'good')

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '② 测 G → 竖直匀速拉 → 读 F → 算 η', PX + 14, PY + 22, { color: '#263238', fs: 11.5, weight: 800 })

  // 固定条件条
  box(ctx, PX + 12, PY + 34, PW - 24, 28, { fill: '#FFF3E0', stroke: '#FFCC80', r: 7 })
  txt(ctx, `固定条件：n = 3 · G动 = 0.5 N · 提升 h = 5 cm`, PX + 22, PY + 48.5, { color: '#8D4E00', fs: 9.4, weight: 800 })

  const rows = [
    [`① 测物重：G = ${fmtN(st.G)}（2 个钩码 × 0.5 N）`, '用测力计竖直挂着钩码，静止时读数'],
    [`② 竖直匀速拉动：运动中读 F = ${fmtN(st.F)}`, '匀速 → 示数稳定 = 绳的拉力（不能停下再读）'],
    [`③ 读刻度尺：h = ${fmtCm(st.hCm)}，s = ${fmtCm(st.sCm)}（= 3h）`, '化单位：h = 0.05 m，s = 0.15 m；s = 3h ✓'],
    [`④ W有 = Gh = 1.0 N × 0.05 m = ${fmtJ(st.WUseful)}`, `W总 = Fs = 0.6 N × 0.15 m = ${fmtJ(st.WTotal)}`],
  ]
  rows.forEach(([main, sub], i) => {
    const lit = t >= S1_ROWS[i]
    const y = PY + 68 + i * 48
    panelRow(ctx, PX + 12, y, PW - 24, 42, lit, i === 1 ? COL.blue : COL.orange, main, sub, 10.2)
  })

  // 结果框
  const done = t >= S1_ROWS[4]
  const yR = PY + 262
  box(ctx, PX + 12, yR, PW - 24, 76, { fill: done ? '#E8F5E9' : '#F8FAFC', stroke: done ? '#A5D6A7' : '#E3EAF2', lw: 1.4 })
  if (done) {
    txt(ctx, `η = W有 / W总 = ${fmtPct(st.eta)}`, PX + PW / 2, yR + 21, { color: COL.greenDk, fs: 19, weight: 900, align: 'center', font: FONT })
    txt(ctx, '= 0.05 J ÷ 0.09 J = G / (nF) = 1.0 N ÷ (3 × 0.6 N)', PX + PW / 2, yR + 42, { color: '#2E7D32', fs: 9.2, weight: 700, align: 'center', font: FONT })
    if (t >= S1_ROWS[5]) txt(ctx, '⚠ 必须竖直匀速、在匀速运动中读数；W总 > W有 → η < 100%', PX + PW / 2, yR + 62, { color: '#BF360C', fs: 8.9, weight: 800, align: 'center' })
  } else {
    txt(ctx, '算一算：η = W有 / W总 = Gh / (Fs) = G / (nF)', PX + PW / 2, yR + 30, { color: '#78909C', fs: 10.2, weight: 800, align: 'center' })
    txt(ctx, '先测 G，再竖直匀速拉动、运动中读 F，量出 h 与 s', PX + PW / 2, yR + 52, { color: '#90A4AE', fs: 9, weight: 700, align: 'center' })
  }
}

/* ---------------- ③ 变量扫描 ---------------- */
function drawStep2(ctx, t) {
  const v = step2View(t)
  const { idx, row, st, landed, allDone } = v
  const liftPx = v.lift * PULLEY_LIFT_PX
  drawPulley(ctx, { n: 3, gh: row.gh, gm: row.gm, liftPx, F: st.F }, { annot: landed, liftMarks: landed })
  if (!landed) sceneBadge(ctx, `第 ${idx + 1} 组：竖直匀速拉动中…`, 'calc')
  else sceneBadge(ctx, `第 ${idx + 1} 组：F = ${fmtN(st.F)} · η = ${fmtPct(st.eta)}`, idx < 3 ? 'warn' : 'good')

  const { PX, PY, PW } = panelCard(ctx)
  txt(ctx, '③ 数据记录表（5 组 · 控制变量）', PX + 14, PY + 22, { color: '#263238', fs: 11.5, weight: 800 })

  // 表头
  const cols = ['次', 'G/N', 'G动/N', 'F/N', 'h/cm', 's/cm', 'η']
  const widths = [24, 38, 46, 38, 40, 40, 58] // 284
  const xs = []
  let cx0 = PX + (PW - 284) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  box(ctx, PX + 8, PY + 35, PW - 16, 23, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 6 })
  cols.forEach((c, i) => txt(ctx, c, xs[i], PY + 47, { color: '#546E7A', fs: 9.1, weight: 800, align: 'center', font: i === 0 || i === 6 ? FONT : MONO }))

  SCAN.forEach((r, i) => {
    const y = PY + 64 + i * 29
    const cur = i === idx
    const lit = i < idx || (i === idx && landed)
    const ac = i < 3 ? COL.orange : COL.purple
    if (cur && !allDone) box(ctx, PX + 8, y, PW - 16, 26, { fill: i < 3 ? '#FFF3E0' : '#F3E5F5', stroke: i < 3 ? '#FFCC80' : '#CE93D8', r: 6, lw: 1.1 })
    const s = r.st
    const vals = lit
      ? [`#${i + 1}`, s.G.toFixed(1), s.gm.toFixed(1), s.F.toFixed(1), s.hCm.toFixed(1), s.sCm.toFixed(1), fmtPct(s.eta)]
      : [`#${i + 1}`, '…', '…', '…', '…', '…', '…']
    vals.forEach((tx, j) => {
      const hot = j === 3 || j === 6
      txt(ctx, tx, xs[j], y + 13.6, {
        color: lit ? (hot ? ac : '#37474F') : '#B0BEC5', fs: j === 6 ? 10.6 : hot ? 10.2 : 9.5,
        weight: hot ? 800 : 700, align: 'center', font: j === 0 ? FONT : MONO,
      })
    })
  })

  // 结论 / 观察框
  const yB = PY + 216
  if (allDone) {
    box(ctx, PX + 12, yB, PW - 24, 122, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.4 })
    txt(ctx, '观察两组对比（每组只改一个条件）：', PX + 22, yB + 16, { color: COL.greenDk, fs: 9.8, weight: 800 })
    txt(ctx, 'G动 不变（0.5 N），G：1.0→2.0→3.0 N', PX + 22, yB + 36, { color: '#2E7D32', fs: 9.4, weight: 700, font: FONT })
    txt(ctx, 'η：55.6% → 66.7% → 71.4% ↑', PX + 22, yB + 53, { color: COL.orange, fs: 10.4, weight: 800, font: FONT })
    txt(ctx, 'G 不变（2.0 N），G动：0.5→1.0→1.5 N', PX + 22, yB + 73, { color: '#2E7D32', fs: 9.4, weight: 700, font: FONT })
    txt(ctx, 'η：66.7% → 55.6% → 47.6% ↓', PX + 22, yB + 90, { color: COL.purple, fs: 10.4, weight: 800, font: FONT })
    txt(ctx, '物重越大 η 越高 · 动滑轮越重 η 越低', PX + PW / 2, yB + 110, { color: COL.greenDk, fs: 11.4, weight: 900, align: 'center' })
  } else {
    box(ctx, PX + 12, yB, PW - 24, 122, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, '边看边想：', PX + 22, yB + 16, { color: '#37474F', fs: 10, weight: 800 })
    paragraph(ctx, '• #1 → #2 → #3：同一滑轮组（G动 = 0.5 N），只增加钩码，η 怎么变？', PX + 22, yB + 36, PW - 44, { fs: 9.2, color: '#546E7A', lh: 14.5 })
    paragraph(ctx, '• #2 → #4 → #5：保持 G = 2.0 N，只换动滑轮，η 怎么变？', PX + 22, yB + 72, PW - 44, { fs: 9.2, color: '#546E7A', lh: 14.5 })
    txt(ctx, '每行都是 n = 3、h = 5 cm（控制变量）', PX + 22, yB + 106, { color: '#90A4AE', fs: 8.8, weight: 700 })
  }
}

/* ---------------- ④ 易错辨析 ---------------- */
function drawStep3(ctx, t) {
  const { idx, card: c3, reveal } = step3View(t)
  drawPulley(ctx, { ...c3.scene, F: S1_ST.F }, { hl: c3.scene.hl, annot: c3.scene.annot, liftMarks: c3.scene.liftMarks })
  sceneBadge(ctx, c3.badge, c3.badgeTone)

  const { PX, PY, PW } = panelCard(ctx)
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
  const nextY = paragraph(ctx, `「${c3.q}」`, PX + 14, qy, PW - 28, { fs: 11.8, color: '#263238', weight: 800, lh: 19 })
  const y0 = Math.max(nextY + 6, PY + 92)

  if (!reveal) {
    box(ctx, PX + 12, y0, PW - 24, 56, { fill: '#FFF8E1', stroke: '#FFE082' })
    txt(ctx, '🤔 想一想：这个说法对吗？', PX + 22, y0 + 19, { color: '#6A4A12', fs: 10.8, weight: 800 })
    txt(ctx, '结合左侧演示的读数判断。', PX + 22, y0 + 39, { color: '#8D6E63', fs: 9.6, weight: 700 })
    box(ctx, PX + 12, y0 + 66, (PW - 32) / 2, 30, { fill: '#FAFCFE', stroke: '#DDE5ED' })
    txt(ctx, '✓ 对', PX + 12 + (PW - 32) / 4, y0 + 81.5, { color: '#90A4AE', fs: 10.6, weight: 800, align: 'center' })
    box(ctx, PX + 20 + (PW - 32) / 2, y0 + 66, (PW - 32) / 2, 30, { fill: '#FAFCFE', stroke: '#DDE5ED' })
    txt(ctx, '✗ 错', PX + 20 + (PW - 32) * 0.75, y0 + 81.5, { color: '#90A4AE', fs: 10.6, weight: 800, align: 'center' })
  } else {
    const ansLines = wrapLines(ctx, c3.ans[1], PW - 44, 9.6, 700)
    const ansH = 16 + ansLines.length * 14 + 10
    box(ctx, PX + 12, y0, PW - 24, ansH, { fill: '#FFEBEE', stroke: '#EF9A9A' })
    txt(ctx, c3.ans[0], PX + 22, y0 + 15, { color: COL.redDk, fs: 11, weight: 800 })
    ansLines.forEach((ln, i) => txt(ctx, ln, PX + 22, y0 + 34 + i * 14, { color: '#8E2020', fs: 9.6, weight: 700 }))
    const yc = y0 + ansH + 10
    const calcLines = c3.calc.split('\n')
    const calcH = 46 + calcLines.length * 17
    box(ctx, PX + 12, yc, PW - 24, calcH, { fill: '#F8FAFC', stroke: '#E3EAF2' })
    txt(ctx, '算一算 / 记一记', PX + 22, yc + 16, { color: '#1565C0', fs: 9.8, weight: 800 })
    calcLines.forEach((ln, i) => {
      txt(ctx, ln, PX + 22, yc + 36 + i * 17, { color: '#37474F', fs: 9.4, weight: 700 })
    })
    const yTip = yc + calcH + 8
    if (yTip + 34 < PY + 340) {
      box(ctx, PX + 12, yTip, PW - 24, 34, { fill: '#E8F5E9', stroke: '#A5D6A7' })
      txt(ctx, `✓ ${c3.tip}`, PX + 22, yTip + 17.5, { color: '#1B5E20', fs: 9.8, weight: 800 })
    }
  }
}

/* ---------------- 底栏一句话（跟随演示节拍，不提前剧透） ---------------- */
function footText(step, t) {
  if (step === 0) {
    if (t < 2.5) return 'n = 3：固定端（动滑轮上端挂钩）+ 左侧下来的一段 + 自由端向上拉，3 段都在提着动滑轮和重物'
    if (t < S0_T2) return 'n = 2：固定端（定滑轮框架下钩）+ 左侧一段；绕过定滑轮后向下的自由端只改变方向，不算 n'
    return '数 n：只数与动滑轮相连的绳子段 → n = 3 时 s = 3h；n = 2 时 s = 2h（固定端连着动滑轮也算 1 段）'
  }
  if (step === 1) {
    if (t < S1_WEIGH) return '先测物重：弹簧测力计竖直挂着 2 个钩码，静止时读 G = 1.0 N'
    if (t < S1_PULL0) return '按 n = 3 绕好，记下钩码底端与绳端在刻度尺上的初始位置（0 刻度处）'
    if (t < S1_F) return '竖直向上匀速缓慢拉动：钩码上升 h，绳端上升 s = 3h，边拉边看测力计示数'
    if (t < S1_PULL1) return '匀速运动中读数：F = 0.6 N → 拉到 5 cm 刻度，h = 5.0 cm、s = 15.0 cm'
    return 'η = W有/W总 = Gh/(Fs) = (1.0×0.05)/(0.6×0.15) = 0.05 J ÷ 0.09 J = 55.6%（= G/(nF)）'
  }
  if (step === 2) {
    const v = step2View(t)
    if (!v.landed) return `第 ${v.idx + 1} 组：n = 3，G = ${fmtN(v.st.G)}，G动 = ${fmtN(v.st.gm)} → 竖直匀速拉动中…`
    if (!v.allDone) {
      return v.idx < 3
        ? `第 ${v.idx + 1} 组：F = ${fmtN(v.st.F)} → η = ${fmtPct(v.st.eta)}（同一滑轮组，只改钩码个数）`
        : `第 ${v.idx + 1} 组：F = ${fmtN(v.st.F)} → η = ${fmtPct(v.st.eta)}（提升同一物重 2.0 N，只改动滑轮重）`
    }
    return 'G动 不变：物重越大 η 越高（55.6%→66.7%→71.4%）；G 不变：动滑轮越重 η 越低（66.7%→55.6%→47.6%）'
  }
  const v3 = step3View(t)
  if (v3.reveal) return ['易错 A：n = 与动滑轮相连的承重绳段数，一定一动可以是 2 段或 3 段', '易错 B：要竖直匀速拉动、在匀速运动中读 F（示数稳定）', '易错 C：W总 > W有 → η < 100%；同一滑轮组同一物重，η 与 h 无关'][v3.idx]
  return '🤔 想一想：这个说法对吗？结合左侧演示的读数来判断，再看看揭晓的结论'
}

function drawScene(ctx, step, t, clock, compact) {
  fillBg(ctx, '#D5E3EF')
  drawPulleyRoom(ctx)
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
const CLEAN_RIG_K = 0.60
const CLEAN_BENCH_Y = 186
const CLEAN_RIG_TY = CLEAN_BENCH_Y - 214 * CLEAN_RIG_K
const CLEAN_RIG_TX = -72
const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
}
const CLEAN_TITLES = [
  '① 数绳段 n：几段绳在提动滑轮和重物？',
  '② 测 G → 匀速拉 → 读 F → 算 η',
  '③ 变量扫描：物重、动滑轮重对 η 的影响',
  '④ 易错辨析：绳段数 · 匀速读数 · 效率上限',
]
const CLEAN_FOOT = [
  'n 只数与动滑轮相连的绳段：固定端系动滑轮 → n=3（s=3h）；系定滑轮 → n=2（s=2h）',
  '竖直匀速拉动中读 F=0.6 N：h=5.0 cm，s=15.0 cm → W有=0.05 J，W总=0.09 J，η=55.6%',
  '物重越大 η 越高（55.6→66.7→71.4%）；动滑轮越重 η 越低（66.7→55.6→47.6%）',
  'n 数动滑轮侧承重绳 · 竖直匀速运动中读 F · η<100% 且同一物重与 h 无关',
]
const CLEAN_ERR_TOPIC = ['绳段数 n', '何时读数', '效率上限']
const CLEAN_ERR_TAG = ['A 绳段数', 'B 何时读数', 'C 效率上限']
const CLEAN_ERR_KEY = ['数动滑轮侧绳段', '匀速运动中读数', 'η<100%·与h无关']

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
function cleanBox(ctx, x, y, w, h, { fill = '#F8FAFC', stroke = '#E3EAF2', lw = 1.2, r = 9 } = {}) {
  card(ctx, x, y, w, h, { r, fill, stroke, lw })
}
function drawCleanRoom(ctx) {
  const g = ctx.createLinearGradient(0, CLEAN_TOP, 0, CLEAN_BENCH_Y)
  g.addColorStop(0, '#D5E3EF')
  g.addColorStop(0.55, '#E6EEF5')
  g.addColorStop(1, '#F0F4F8')
  ctx.fillStyle = g
  ctx.fillRect(-320, CLEAN_TOP, 640, CLEAN_BENCH_Y - CLEAN_TOP)
  for (let i = 0; i < 6; i += 1) {
    const x = -300 + i * 112
    const lg = ctx.createLinearGradient(x, 0, x + 44, 0)
    lg.addColorStop(0, 'rgba(255,255,255,0)')
    lg.addColorStop(0.5, 'rgba(255,255,255,0.22)')
    lg.addColorStop(1, 'rgba(255,255,255,0)')
    ctx.fillStyle = lg
    ctx.fillRect(x, CLEAN_TOP, 44, CLEAN_BENCH_Y - CLEAN_TOP)
  }
  const tg = ctx.createLinearGradient(0, CLEAN_BENCH_Y, 0, CLEAN_BENCH_Y + 14)
  tg.addColorStop(0, '#D3A26B')
  tg.addColorStop(0.35, '#C08B52')
  tg.addColorStop(1, '#A8753F')
  ctx.fillStyle = tg
  ctx.fillRect(-320, CLEAN_BENCH_Y, 640, 14)
  ctx.strokeStyle = 'rgba(255,235,205,0.75)'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(-320, CLEAN_BENCH_Y + 0.8)
  ctx.lineTo(320, CLEAN_BENCH_Y + 0.8)
  ctx.stroke()
  const fg = ctx.createLinearGradient(0, CLEAN_BENCH_Y + 14, 0, 226)
  fg.addColorStop(0, '#8D5C31')
  fg.addColorStop(1, '#6B431F')
  ctx.fillStyle = fg
  ctx.fillRect(-320, CLEAN_BENCH_Y + 14, 640, 226 - CLEAN_BENCH_Y - 14)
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
function cleanPulley(ctx, v, o = {}) {
  ctx.save()
  ctx.translate(CLEAN_RIG_TX, CLEAN_RIG_TY)
  ctx.scale(CLEAN_RIG_K, CLEAN_RIG_K)
  drawPulleyScene(ctx, v, o)
  ctx.restore()
}

function cleanLive(step, t) {
  if (step === 0) {
    const v = step0View(t)
    const n = v.n
    const counted = v.k === n && v.k > 0
    return [
      ['当前绕法', `n=${n} · ${n === 3 ? '向上拉' : '向下拉'}`, n === 3 ? COL.orange : COL.teal],
      ['承重绳段数', counted ? `${n} 段` : v.k > 0 ? `数到 ${v.k} 段` : '—', COL.orangeLt],
      ['绳端距离 s', counted ? `s=${n}h=${5 * n}cm` : '—', COL.green],
      ['绕法对比', t >= S0_T2 ? 'η 相同' : '—', COL.purple],
    ]
  }
  if (step === 1) {
    const v = step1View(t)
    const state = t < S1_WEIGH ? '测物重 G…' : t < S1_PULL0 ? '记初始位置' : t < S1_PULL1 ? '匀速拉动中' : '拉动完成 ✓'
    return [
      ['当前状态', state, t >= S1_PULL1 ? COL.green : COL.blue],
      ['G 物重', '1.0 N', COL.orange],
      ['F 示数', t >= S1_F ? fmtN(v.st.F) : '—', COL.red],
      ['η = G/(nF)', t >= S1_ROWS[4] ? fmtPct(v.st.eta) : '—', COL.green],
    ]
  }
  if (step === 2) {
    const v = step2View(t)
    const st = v.row.st
    return [
      ['当前组', `${v.idx + 1}/5 · G=${st.G.toFixed(1)}N`, v.idx < 3 ? COL.orange : COL.purple],
      ['G动', `${st.gm.toFixed(1)} N`, COL.purple],
      ['F 示数', v.landed ? fmtN(st.F) : '—', COL.red],
      ['η', v.landed ? fmtPct(st.eta) : '—', COL.green],
    ]
  }
  const v = step3View(t)
  return [
    ['当前误区', CLEAN_ERR_TAG[v.idx], COL.blue],
    ['判断', '✗ 说法错误', COL.red],
    ['关键', v.reveal ? CLEAN_ERR_KEY[v.idx] : '—', COL.green],
    ['本组', 'n=3 · η=55.6%', COL.teal],
  ]
}
function cleanStatus(step, t) {
  if (step === 0) {
    const v = step0View(t)
    if (t < S0_T1) {
      if (v.k === 0) return ['数一数：几段绳提动滑轮？', 'info']
      if (v.k < 3) return [`n=3：已数到 ${v.k} 段…`, 'warn']
      return ['n=3 ✓ 3 段承重绳（向上拉）', 'ok']
    }
    if (t < S0_T2) {
      if (!v.freeX) return [`换成 n=2：已数 ${Math.min(v.k, 2)} 段…`, 'info']
      return ['n=2 ✓ 自由端向下拉不算 n', 'ok']
    }
    return ['✓ 对比：n=3 s=3h · n=2 s=2h', 'ok']
  }
  if (step === 1) {
    if (t < S1_WEIGH) return ['测物重：2 钩码 × 0.5 N = 1.0 N', 'info']
    if (t < S1_PULL0) return ['记初始位置：钩码/绳端 0 刻度', 'info']
    if (t < S1_F) return ['竖直向上匀速拉动中…', 'info']
    if (t < S1_PULL1) return ['匀速运动中读 F = 0.6 N', 'info']
    if (t < S1_ROWS[4]) return ['拉完：h=5.0 cm · s=15.0 cm', 'info']
    return ['η = 55.6% < 100% ✓', 'ok']
  }
  if (step === 2) {
    const v = step2View(t)
    if (!v.landed) return [`第 ${v.idx + 1}/5 组：匀速拉动中…`, 'info']
    if (!v.allDone) return [`第 ${v.idx + 1} 组：F=${fmtN(v.row.st.F)} · η=${fmtPct(v.row.st.eta)}`, v.idx < 3 ? 'warn' : 'info']
    return ['5 组完成 ✓ 物重↑η↑ · G动↑η↓', 'ok']
  }
  const v = step3View(t)
  return [`易错 ${v.card.short} · ${CLEAN_ERR_TOPIC[v.idx]}`, 'warn']
}

/* ---------------- clean ① 数绳段 n ---------------- */
function drawCleanStep0(ctx, t) {
  const v = step0View(t)
  const st = pulleyState({ n: v.n, gh: 2, gm: 0.5 })
  cleanPulley(ctx, { n: v.n, gh: 2, gm: 0.5, liftPx: 0, F: st.F }, { hl: { k: v.k, freeX: v.freeX } })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '① 数绳段 n · 逐段点亮承重绳', PX + 12, PY + 16, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })

  if (t < S0_T1) {
    const litAt = [0.6, 1.1, 1.6]
    const rows = [
      '① 固定端系动滑轮上端挂钩 ✓',
      '② 绕过定滑轮从左边下来 ✓',
      '③ 自由端向上拉也提着动滑轮 ✓',
    ]
    cleanBox(ctx, PX + 12, PY + 30, PW - 24, 38, { fill: '#FFF8E1', stroke: '#FFE082', r: 8 })
    cleanFitTxt2(ctx, '🤔 自由端向上拉，几段绳在提动滑轮？', PX + 22, PY + 49, PW - 44, { color: '#6A4A12', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    const done = v.k === 3
    cleanBox(ctx, PX + 12, PY + 74, PW - 24, 48, { fill: done ? '#E8F5E9' : '#F8FAFC', stroke: done ? '#66BB6A' : '#E3EAF2', lw: 1.4, r: 8 })
    cleanTxt2(ctx, v.k === 0 ? 'n = ？' : v.k < 3 ? `n = ${v.k} … 还没数完` : 'n = 3 ✓', PX + PW / 2, PY + 98, {
      color: v.k === 0 ? '#90A4AE' : done ? COL.greenDk : COL.orangeLt, fs: done ? 21 : 16, weight: 900, align: 'center',
    })
    rows.forEach((s, i) => {
      const lit = t >= litAt[i]
      const y = PY + 132 + i * 29
      cleanBox(ctx, PX + 12, y, PW - 24, 25, { fill: lit ? '#FAFCFE' : '#F8FAFC', stroke: lit ? '#FFCC80' : '#E3EAF2', r: 7, lw: 1 })
      cleanFitTxt2(ctx, lit ? s : `… ${['① 固定端', '② 绕回来的一段', '③ 自由端'][i]}（还没数到）`, PX + 20, y + 13, PW - 38, {
        color: lit ? '#37474F' : '#B0BEC5', fs: 10.2, weight: lit ? 800 : 700, align: 'left', minFs: 10.0,
      })
    })
    cleanBox(ctx, PX + 12, PY + 223, PW - 24, 44, { fill: '#E3F2FD', stroke: '#90CAF9', r: 8 })
    cleanFitTxt2(ctx, '隔离定滑轮，只看动滑轮这一侧', PX + 22, PY + 237, PW - 44, { color: '#0D47A1', fs: 10.2, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, 'n = 3 → 绳端移动距离 s = 3h', PX + 22, PY + 254, PW - 44, { color: '#0D47A1', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
  } else if (t < S0_T2) {
    const litAt = [2.6, 3.2, 3.6]
    const rows = [
      '① 固定端系定滑轮框架下钩 ✓',
      '② 动滑轮左侧绕回定滑轮 ✓',
      '③ 自由端向下拉 ✗ 不算 n',
    ]
    cleanBox(ctx, PX + 12, PY + 30, PW - 24, 38, { fill: '#E0F2F1', stroke: '#80CBC4', r: 8 })
    cleanFitTxt2(ctx, '换成 n = 2 绕法：自由端向下拉', PX + 22, PY + 49, PW - 44, { color: '#00695C', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    const done = v.freeX
    cleanBox(ctx, PX + 12, PY + 74, PW - 24, 48, { fill: done ? '#E8F5E9' : '#F8FAFC', stroke: done ? '#66BB6A' : '#E3EAF2', lw: 1.4, r: 8 })
    cleanTxt2(ctx, v.k === 0 && !done ? 'n = ？' : !done ? `n = ${Math.max(1, v.k)} … 再看自由端` : 'n = 2 ✓', PX + PW / 2, PY + 98, {
      color: v.k === 0 && !done ? '#90A4AE' : done ? COL.greenDk : COL.orangeLt, fs: done ? 21 : 16, weight: 900, align: 'center',
    })
    rows.forEach((s, i) => {
      const lit = t >= litAt[i]
      const y = PY + 132 + i * 29
      cleanBox(ctx, PX + 12, y, PW - 24, 25, { fill: lit ? '#FAFCFE' : '#F8FAFC', stroke: lit ? (i === 2 ? '#EF9A9A' : '#FFCC80') : '#E3EAF2', r: 7, lw: 1 })
      cleanFitTxt2(ctx, lit ? s : `… ${['① 固定端', '② 绕回来的一段', '③ 自由端'][i]}（还没数到）`, PX + 20, y + 13, PW - 38, {
        color: lit ? (i === 2 ? '#B71C1C' : '#37474F') : '#B0BEC5', fs: 10.2, weight: lit ? 800 : 700, align: 'left', minFs: 10.0,
      })
    })
    cleanBox(ctx, PX + 12, PY + 223, PW - 24, 44, { fill: '#FFF3E0', stroke: '#FFCC80', r: 8 })
    cleanFitTxt2(ctx, '自由端只改变拉力方向，不算 n', PX + 22, PY + 237, PW - 44, { color: '#B71C1C', fs: 10.2, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, 'n = 2 → 绳端移动距离 s = 2h', PX + 22, PY + 254, PW - 44, { color: '#00695C', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
  } else {
    const c3 = pulleyState({ n: 3, gh: 2, gm: 0.5 })
    const c2 = pulleyState({ n: 2, gh: 2, gm: 0.5 })
    const cards = [
      { c: COL.orange, bg: '#FFF3E0', st: '#FFCC80', title: 'n = 3 · 自由端向上拉', l1: '固定端系动滑轮上端挂钩', l2: '3 段承重绳 → s = 3h（15 cm）', l3: `G=1.0N/G动=0.5N：F=${fmtN(c3.F)} η=${fmtPct(c3.eta)}` },
      { c: COL.teal, bg: '#E0F2F1', st: '#80CBC4', title: 'n = 2 · 自由端向下拉', l1: '固定端系定滑轮框架下钩', l2: '2 段承重绳 → s = 2h（10 cm）', l3: `同一滑轮：F=${fmtN(c2.F)} η=${fmtPct(c2.eta)}` },
    ]
    cards.forEach((cd, i) => {
      const y = PY + 30 + i * 86
      cleanBox(ctx, PX + 12, y, PW - 24, 80, { fill: cd.bg, stroke: cd.st, lw: 1.3, r: 8 })
      ctx.fillStyle = cd.c
      rr(ctx, PX + 12, y + 8, 4, 64, 2)
      ctx.fill()
      cleanTxt2(ctx, cd.title, PX + 26, y + 16, { color: cd.c, fs: 10.8, weight: 800, align: 'left' })
      cleanTxt2(ctx, cd.l1, PX + 26, y + 34, { color: '#455A64', fs: 10.0, weight: 700, align: 'left' })
      cleanFitTxt2(ctx, cd.l2, PX + 26, y + 50, PW - 44, { color: '#263238', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
      cleanFitTxt2(ctx, cd.l3, PX + 26, y + 67, PW - 44, { color: cd.c, fs: 10.0, weight: 800, align: 'left', minFs: 10.0 })
    })
    cleanBox(ctx, PX + 12, PY + 206, PW - 24, 58, { fill: '#E8F5E9', stroke: '#A5D6A7', r: 8 })
    cleanTxt2(ctx, '✓ 数 n 口诀', PX + 22, PY + 220, { color: COL.greenDk, fs: 10.4, weight: 800, align: 'left' })
    cleanFitTxt2(ctx, '只数与动滑轮相连的绳段，与滑轮个数无关', PX + 22, PY + 235, PW - 44, { color: '#2E7D32', fs: 10.0, weight: 700, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, '同一滑轮组换绕法：η 相同（与 n、h 无关）', PX + 22, PY + 251, PW - 44, { color: '#2E7D32', fs: 10.0, weight: 800, align: 'left', minFs: 10.0 })
  }
}

/* ---------------- clean ② 测 G·匀速拉·读 F ---------------- */
function drawCleanStep1(ctx, t) {
  const v = step1View(t)
  const st = v.st
  cleanPulley(ctx, { n: 3, gh: 2, gm: 0.5, liftPx: v.lift * PULLEY_LIFT_PX, F: st.F, weigh: v.weigh ? 2 : null })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '② 测 G → 竖直匀速拉 → 读 F', PX + 12, PY + 16, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })
  cleanBox(ctx, PX + 12, PY + 28, PW - 24, 26, { fill: '#FFF3E0', stroke: '#FFCC80', r: 7 })
  cleanFitTxt2(ctx, '固定：n=3 · G动=0.5N · 提升 h=5 cm', PX + 22, PY + 41.5, PW - 44, { color: '#8D4E00', fs: 10.2, weight: 800, align: 'left', minFs: 10.0 })

  const rows = [
    ['① 测物重：G = 1.0 N（静止时读）', '2 个钩码 × 0.5 N，竖直挂稳后读数'],
    ['② 匀速拉：运动中读 F = 0.6 N', '竖直匀速拉动，示数稳定 = 绳的拉力'],
    ['③ 量距离：h = 5.0 cm，s = 15.0 cm', 's = 3h；化单位 h=0.05 m，s=0.15 m'],
    ['④ W有 = Gh = 0.05 J，W总 = Fs = 0.09 J', 'W有 = 1.0×0.05；W总 = 0.6×0.15'],
  ]
  rows.forEach(([main, sub], i) => {
    const lit = t >= S1_ROWS[i]
    const y = PY + 60 + i * 38
    cleanBox(ctx, PX + 12, y, PW - 24, 34, { fill: lit ? '#FAFCFE' : '#F8FAFC', stroke: lit ? '#DDE5ED' : '#EEF2F6', r: 8, lw: 1.1 })
    if (lit) {
      ctx.fillStyle = i === 1 ? COL.blue : COL.orange
      rr(ctx, PX + 12, y + 6, 4, 22, 2)
      ctx.fill()
    }
    cleanFitTxt2(ctx, lit ? main : '…', PX + 24, y + 12, PW - 48, { color: lit ? '#263238' : '#B0BEC5', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    if (lit) cleanFitTxt2(ctx, sub, PX + 24, y + 25, PW - 48, { color: '#546E7A', fs: 9.8, weight: 700, align: 'left', minFs: 9.8 })
  })

  const done = t >= S1_ROWS[4]
  const yR = PY + 214
  cleanBox(ctx, PX + 12, yR, PW - 24, 58, { fill: done ? '#E8F5E9' : '#F8FAFC', stroke: done ? '#A5D6A7' : '#E3EAF2', lw: 1.4, r: 8 })
  if (done) {
    cleanFitTxt2(ctx, `η = W有 / W总 = ${fmtPct(st.eta)}`, PX + PW / 2, yR + 17, PW - 40, { color: COL.greenDk, fs: 15.4, weight: 900, align: 'center', minFs: 12 })
    cleanFitTxt2(ctx, '= 0.05 J ÷ 0.09 J = G/(nF)', PX + PW / 2, yR + 35, PW - 40, { color: '#2E7D32', fs: 10.0, weight: 700, align: 'center', minFs: 10.0 })
    if (t >= S1_ROWS[5]) cleanFitTxt2(ctx, '⚠ 匀速运动中读数；W总 > W有 → η < 100%', PX + PW / 2, yR + 50, PW - 40, { color: '#BF360C', fs: 9.8, weight: 800, align: 'center', minFs: 9.8 })
  } else {
    cleanFitTxt2(ctx, 'η = W有 / W总 = Gh/(Fs) = G/(nF)', PX + PW / 2, yR + 21, PW - 40, { color: '#78909C', fs: 10.4, weight: 800, align: 'center', minFs: 10.0 })
    cleanFitTxt2(ctx, '先测 G → 匀速拉读 F → 量出 h 与 s', PX + PW / 2, yR + 40, PW - 40, { color: '#90A4AE', fs: 10.0, weight: 700, align: 'center', minFs: 10.0 })
  }
}

/* ---------------- clean ③ 变量扫描 5 组 ---------------- */
function drawCleanStep2(ctx, t) {
  const v = step2View(t)
  const { idx, row, st, landed, allDone } = v
  cleanPulley(ctx, { n: 3, gh: row.gh, gm: row.gm, liftPx: v.lift * PULLEY_LIFT_PX, F: st.F })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '③ 数据记录表（5 组 · 控制变量）', PX + 12, PY + 16, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })
  cleanTxt2(ctx, '每组 n=3 · h=5 cm · s=15 cm', PX + 12, PY + 33, { color: '#78909C', fs: 10.0, weight: 700, align: 'left' })

  const cols = ['次', 'G/N', 'G动/N', 'F/N', 's/cm', 'η']
  const widths = [30, 44, 46, 42, 44, 52]
  const xs = []
  let cx0 = PX + (PW - 258) / 2
  widths.forEach((wd) => { xs.push(cx0 + wd / 2); cx0 += wd })
  cleanBox(ctx, PX + 10, PY + 43, PW - 20, 19, { fill: '#F4F7FA', stroke: '#E3EAF2', r: 6 })
  cols.forEach((c, i) => cleanTxt2(ctx, c, xs[i], PY + 53, { color: '#546E7A', fs: 10.0, weight: 800, align: 'center', font: MONO }))

  SCAN.forEach((r, i) => {
    const y = PY + 66 + i * 26
    const cur = i === idx
    const lit = i < idx || (i === idx && landed)
    const ac = i < 3 ? COL.orange : COL.purple
    if (cur && !allDone) cleanBox(ctx, PX + 10, y, PW - 20, 24, { fill: i < 3 ? '#FFF3E0' : '#F3E5F5', stroke: i < 3 ? '#FFCC80' : '#CE93D8', r: 6, lw: 1.1 })
    const s = r.st
    const vals = lit
      ? [`#${i + 1}`, s.G.toFixed(1), s.gm.toFixed(1), s.F.toFixed(1), s.sCm.toFixed(1), fmtPct(s.eta)]
      : [`#${i + 1}`, '…', '…', '…', '…', '…']
    vals.forEach((tx, j) => {
      const hot = j === 3 || j === 5
      cleanTxt2(ctx, tx, xs[j], y + 12.6, { color: lit ? (hot ? ac : '#37474F') : '#B0BEC5', fs: j === 5 ? 10.8 : hot ? 10.4 : 10.0, weight: hot ? 800 : 700, align: 'center', font: j === 0 ? CLEAN_FONT : MONO })
    })
  })

  const yB = PY + 204
  if (allDone) {
    cleanBox(ctx, PX + 12, yB, PW - 24, 64, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.4, r: 8 })
    cleanTxt2(ctx, '✓ 控制变量结论', PX + 22, yB + 13, { color: COL.greenDk, fs: 10.4, weight: 800, align: 'left' })
    cleanFitTxt2(ctx, 'G动不变：G↑ → η↑（55.6→71.4%）', PX + 22, yB + 31, PW - 44, { color: COL.orange, fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, 'G不变：G动↑ → η↓（66.7→47.6%）', PX + 22, yB + 48, PW - 44, { color: COL.purple, fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
  } else {
    cleanBox(ctx, PX + 12, yB, PW - 24, 64, { fill: '#F8FAFC', stroke: '#E3EAF2', r: 8 })
    cleanTxt2(ctx, '边看边想（只改一个条件）：', PX + 22, yB + 12, { color: '#37474F', fs: 10.2, weight: 800, align: 'left' })
    cleanFitTxt2(ctx, '#1→#2→#3：G动不变，只增钩码，η？', PX + 22, yB + 29, PW - 44, { color: '#546E7A', fs: 10.0, weight: 700, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, '#2→#4→#5：G不变，只换动滑轮，η？', PX + 22, yB + 45, PW - 44, { color: '#546E7A', fs: 10.0, weight: 700, align: 'left', minFs: 10.0 })
  }
}

/* ---------------- clean ④ 易错辨析 ---------------- */
function drawCleanStep3(ctx, t) {
  const { idx, card: c3 } = step3View(t)
  cleanPulley(ctx, { ...c3.scene, F: S1_ST.F })
  const PX = 28
  const PY = -86
  const PW = 286
  card(ctx, PX, PY, PW, 276, { r: 12, fill: 'rgba(255,255,255,0.97)', stroke: '#DDE5ED' })
  cleanTxt2(ctx, '④ 易错辨析（答案常显 · 当前高亮）', PX + 12, PY + 16, { fs: 11.4, weight: 800, color: '#263238', align: 'left' })

  const items = [
    { tag: CLEAN_ERR_TAG[0], c: COL.orange, q: 'n 就是滑轮的个数？', ans: '✗ 错：n 是与动滑轮相连的承重绳段数', key: '固定端系动滑轮上挂钩 → n=3，s=3h' },
    { tag: CLEAN_ERR_TAG[1], c: COL.blue, q: '停稳再读，比匀速时更准？', ans: '✗ 错：要竖直匀速拉动、在运动中读数', key: '本组 G=1.0N、G动=0.5N → F=0.6N' },
    { tag: CLEAN_ERR_TAG[2], c: COL.purple, q: 'η 能超 100%？与 h 有关？', ans: '✗ 错：η<100%；同一物重 η 与 h 无关', key: 'h 从 5→10 cm，η 仍为 55.6%' },
  ]
  items.forEach((it, i) => {
    const top = PY + 28 + i * 80
    const on = i === idx
    cleanBox(ctx, PX + 12, top, PW - 24, 74, { fill: on ? '#FFF8E1' : '#FAFCFE', stroke: on ? '#FB8C00' : '#E3EAF2', lw: on ? 1.8 : 1.1, r: 9 })
    cleanFitTxt2(ctx, it.tag, PX + 22, top + 16, 68, { color: it.c, fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, it.q, PX + 94, top + 16, PW - 118, { color: '#263238', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, it.ans, PX + 22, top + 36, PW - 44, { color: '#B71C1C', fs: 10.4, weight: 800, align: 'left', minFs: 10.0 })
    cleanFitTxt2(ctx, it.key, PX + 22, top + 55, PW - 44, { color: '#2E7D32', fs: 10.4, weight: 700, align: 'left', minFs: 10.0 })
  })
}

function drawCleanScene(ctx, step, t) {
  drawCleanRoom(ctx)
  if (step === 0) drawCleanStep0(ctx, t)
  else if (step === 1) drawCleanStep1(ctx, t)
  else if (step === 2) drawCleanStep2(ctx, t)
  else drawCleanStep3(ctx, t)
  const [status, tone] = cleanStatus(step, t)
  drawCleanTop2(ctx, CLEAN_TITLES[step], status, tone)
  drawCleanSummary2(ctx, CLEAN_FOOT[step])
}

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  return { done }
}

/* ================================================================== */
export default function PulleyEfficiencyScene() {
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
      // 每 0.1 s 或状态切换时刷新右侧栏：画布与 DOM 同帧同值（阈值时刻误差 ≤ 0.1 s）
      const key = cleanRef.current
        ? `${s.step}|${st.done ? 1 : 0}|${s.run ? Math.floor(s.t * 24) : Math.floor(s.t * 4)}`
        : `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        if (cleanRef.current || s.step === 2) flushSync(bump)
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
    '▶ 演示：数绳段 n（n = 3 与 n = 2 对照）',
    '▶ 演示：测物重 → 匀速拉 → 读 F → 算 η',
    '▶ 演示：5 组数据看物重、动滑轮重对 η 的影响',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：数一数承担动滑轮和重物的绳段…',
    '正在演示：测 G、竖直匀速拉动、运动中读 F…',
    '正在演示：逐组匀速拉动，5 组数据落账…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：数绳段 n（n=3 与 n=2）',
    '▶ 演示：测 G·匀速拉·读 F',
    '▶ 演示：5 组扫描看 η 变化',
    '▶ 演示：三个易错说法辨析',
  ]
  const CLEAN_RUN = [
    '正在演示：逐段数承重绳…',
    '正在演示：测 G、匀速拉、读 F…',
    '正在演示：5 组逐组匀速拉动…',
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
    const nNow = v0.n
    const counted = v0.k === nNow && v0.k > 0
    const mode = nNow === 3 ? '向上拉' : '向下拉'
    const idleTxt = compact ? `n = ${nNow} · 计数中` : `n = ${nNow} · 数一数…`
    liveItems = [
      ['当前绕法', counted ? `n = ${nNow} · ${mode}` : idleTxt, nNow === 3 ? COL.orange : COL.teal],
      ['承重绳段数', counted ? `${nNow} 段（${nNow === 3 ? '①②③' : '①②'}）` : v0.k > 0 ? `已数到 ${v0.k} 段…` : '—', COL.orangeLt],
      ['绳端距离 s', counted ? `s = ${nNow}h = ${5 * nNow} cm` : '—', COL.green],
    ]
  } else if (step === 1) {
    const stateTxt = s.t < S1_WEIGH ? '测物重 G…' : s.t < S1_PULL0 ? '记初始位置' : s.t < S1_PULL1 ? (compact ? '拉动中…' : '匀速拉动中…') : '拉动完成 ✓'
    liveItems = [
      ['当前状态', stateTxt, s.t >= S1_PULL1 ? COL.green : COL.blue],
      ['F 示数（运动中）', s.t >= S1_F ? fmtN(v1.st.F) : '—', COL.red],
      ['η = G/(nF)', s.t >= S1_PULL1 ? fmtPct(v1.st.eta) : '—', COL.green],
    ]
  } else if (step === 2) {
    const row = SCAN[v2.idx]
    const grp = compact
      ? (v2.landed ? `${v2.idx + 1}/${SCAN.length} ${row.st.G.toFixed(1)}/${row.st.gm.toFixed(1)}` : `${v2.idx + 1}/${SCAN.length} 拉动中`)
      : (v2.landed ? `#${v2.idx + 1}/${SCAN.length} · ${row.st.G.toFixed(1)} / ${row.st.gm.toFixed(1)} N` : `#${v2.idx + 1}/${SCAN.length} · 拉动中…`)
    liveItems = [
      [compact ? '当前组 G/G动' : '当前组 G / G动', grp, v2.idx < 3 ? COL.orange : COL.purple],
      ['F 示数', v2.landed ? fmtN(row.st.F) : '—', COL.red],
      ['η = Gh/(Fs)', v2.landed ? fmtPct(row.st.eta) : '—', COL.green],
    ]
  } else {
    const keys = compact ? ['数动滑轮侧绳段', '匀速运动中读数', 'η<100%'] : ['n 数动滑轮侧绳段', '匀速运动中读数', 'η<100%，与h无关']
    liveItems = [
      ['当前误区', ['A · 绳段数 n', 'B · 何时读数', 'C · 效率上限'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? COL.red : COL.orangeLt],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
    ]
  }

  const footNote = compact
    ? '口径：g = 10 N/kg · 钩码 0.5 N/个 · 测力计 0–5 N，分度 0.2 N'
    : '口径：g = 10 N/kg；每个钩码 50 g → 0.5 N（1–6 个）；n = 与动滑轮相连、承担动滑轮和重物的绳子段数；s = nh；竖直匀速拉动中读 F；W有 = Gh，W总 = Fs，η = W有/W总 = Gh/(Fs) = G/(nF) < 100%；绳重与摩擦按理想拉力的 20% 等效计入（F = (G+G动)/n × 1.2，读数落在 0.1 N 估读格上）。'
  const title = '测量滑轮组的机械效率'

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
        <NbPulleyLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{cleanLandscape ? '测量滑轮组机械效率' : compact ? '测量滑轮组机械效率' : '⚙️ 测量滑轮组的机械效率'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '数绳段 n · 测 G 与 F · 变量扫描 · 易错' : '数绳段 n + 测 G 与 F + 变量扫描 + 易错辨析'}</div>}
              </div>
              <span style={styles.badge}>八年级下</span>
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
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.6 : compact ? 9.2 : 11, whiteSpace: cleanLandscape || compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</b>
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