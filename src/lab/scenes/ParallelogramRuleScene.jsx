/**
 * ParallelogramRuleScene.jsx — 验证力的平行四边形定则（力学 · 高中力学 · 必修一）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（对标抖音同知识点优秀视频：先抛问题 → 演示 → 读数/作图 → 结论与易错）
 *     ① 器材与固定：木板+白纸（图钉四角）→ 橡皮条（A 点固定）→ 两细绳套 → 两只测力计（0–5 N 校零），
 *        讲清「两次都把结点拉到同一位置 O」的等效替代
 *     ② 两力拉 O：方案 A F₁ = 3.0 N、F₂ = 4.0 N 互成 90°（水平分量恰好抵消，合力沿 AO 竖直向下），
 *        结点 O₀ → O，读数、描 O 点、记两绳方向
 *     ③ 一力拉回 O：一只测力计沿 AO 延长线把结点拉回同一位置 O，读 F′ = 5.0 N（实测合力）
 *     ④ 作平行四边形：标度 1 N = 32 px，作 F₁、F₂ 图示 → 虚线补全 → 对角线 F = 5.00 N；
 *        比较 F 与 F′（ΔF/F = 0.0% ≤ 5%、Δθ = 0° ≤ 5°）→ 结论 + 三条易错辨析
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbParallelogramLab（NB 同款写实实验台：4 件错序装配 → 选方案 A/B/C →
 *        ① 两力拉 O → ② 一力拉回 O → ③ 作平行四边形对比 → 记录 → ≥2 方案结论闸门）
 * 口径全部来自 parallelogramModel.js；画法来自 parallelogramRig.js（与 Tab2 共用同一套 NB 同款器材，设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import RichText from '../ui/RichText'
import NbParallelogramLab from './NbParallelogramLab'
import { SOLVED } from './parallelogramModel'
import {
  PR_A, PR_O, PR_O0, clamp01, lerp, easeOut, pillTag,
  drawPrBoard, drawPrBand, drawPrString, drawPrTrial, drawPrTargetO,
} from './parallelogramRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480

/* Tab1 左侧演示区（x −344..18，y −122..116）映射 rig 坐标（k = 0.54，方案 A 整台器材含斜向测力计全在框内） */
const VIEW = { k: 0.54, tx: -168, ty: -14 }
const ANIM = 0.95
const S0_MARKS = [0.6, 1.8, 3.0, 4.2]
const S1_P0 = 0.8
const S2_P0 = 0.8
const S3_P0 = 0.6
const S3_SPAN = 3.4 // 作图：0–0.30 F₁ ｜ 0.30–0.55 F₂ ｜ 0.55–0.78 虚线 ｜ 0.78–1 对角线
const S3_ERR = [
  '误区 A：两次结点位置不同 → 形变不同，效果就不相同 ✗',
  '误区 B：F 是作图的合力，F′ 是实测的合力，别写反 ✗',
  '误区 C：测力计未校零 / 不与木板平行 → 读数不准 ✗',
]
const DUR = [8.2, 8.8, 8.6, 9.4]

const COL = {
  orange: '#E65100',
  orangeLt: '#FB8C00',
  blue: '#1565C0',
  teal: '#00796B',
  green: '#2E7D32',
  purple: '#6A1B9A',
  red: '#C62828',
}

const SA = SOLVED[0]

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
  purpose: '用**等效替代法**验证：互成角度的两个力 F₁、F₂ 的合力，是否等于以它们为邻边所作平行四边形的**对角线**。',
  principle: '**等效替代**：两次都把橡皮条结点拉到**同一位置 O** → 形变相同、效果相同，一个力 F′ 就替代了两个力 F₁、F₂。\n**平行四边形定则**：以 F₁、F₂ 的有向线段为邻边作平行四边形，**对角线**即合力 F。\n比较 F（作图）与 F′（实测）：误差允许范围内（**ΔF/F ≤ 5%、Δθ ≤ 5°**）**大小相等、方向相同**，即验证定则。',
  apparatus: '**方木板**、**白纸**、**图钉**、**橡皮条**（带小圆环）、**细绳套 ×2**、**弹簧测力计 ×2**（0–5 N，分度 0.2 N）、**刻度尺**、**三角板**、**铅笔**。',
}

const STEPS = [
  { short: '① 器材固定', name: '器材与固定' },
  { short: '② 两力拉 O', name: '两力拉 O' },
  { short: '③ 一力拉回', name: '一力拉回 O' },
  { short: '④ 作图对比', name: '作图对比' },
]

const TOP_TITLE = [
  '① 器材与固定：为什么两次都要把结点拉到同一位置 O？',
  '② 两力拉 O：读出 F₁、F₂，并描下 O 点与两绳方向',
  '③ 一力拉回 O：一个力能替代两个力的效果吗？',
  '④ 作平行四边形：对角线与实测 F′ 相等吗？',
]
const RIGHT_TIP = ['高一 · 必修一 · 力的合成', '等效替代 · 同一位置 O', '测力计 0–5 N · 估读 0.1 N', 'ΔF/F ≤ 5% · Δθ ≤ 5°']

const STEP_GUIDE = [
  [
    '器材：**方木板**、**白纸**（图钉四角固定）、**橡皮条**（带小圆环）、**细绳套 ×2**、**弹簧测力计 ×2**（0–5 N，分度 0.2 N）。',
    '橡皮条一端用图钉固定在 **A 点**，另一端小圆环（结点）自然伸长到 **O₀**，再在结点上系**两个细绳套**。',
    '两只测力计钩在绳套上并**校零**；拉时测力计轴线与细绳共线，且都与木板平面**平行**。',
  ],
  [
    '两只测力计互成角度拉橡皮条，使结点到达某一位置 **O**（两读数都不能超过 5 N 量程）。',
    '读出两只测力计示数：本台 **F₁ = 3.0 N、F₂ = 4.0 N**，两绳夹角 **90°**；读数估读到 **0.1 N**。',
    '用铅笔描下**结点 O 的位置**和**两条细绳的方向**（沿细绳描两点，过 O 作直线）。',
  ],
  [
    '只用**一只**测力计钩住细绳套，把结点拉到**同一位置 O**，记下读数 **F′ = 5.0 N** 和方向。',
    '结点两次都在 O → 橡皮条形变相同 → F′ 与 F₁、F₂ 共同作用的效果相同（**等效替代**）。',
    'F′ 沿 AO 延长线竖直向下；本台 F₁、F₂ 水平分量恰好抵消，合力一定沿 AO。',
  ],
  [
    '选标度：1 N 用同一段长度表示（本台 1 N = 32 px），从 O 沿两绳方向画出 **F₁、F₂ 的图示**。',
    '以 F₁、F₂ 为邻边补全**平行四边形**（虚线），对角线即合力 **F = 5.00 N**，方向竖直向下。',
    '比较 F 与 F′：**ΔF/F = 0.0% ≤ 5%、Δθ = 0° ≤ 5°**，在误差允许范围内大小相等、方向相同。',
  ],
]

const STEP_NOTES = [
  [
    '两测力计先**校零**；拉时与木板平行，弹簧轴线与细绳共线。',
    '结点 O 不要取在离木板太近处，以便描点、作图。',
    '细绳套稍长些，描方向更准；同一次实验白纸不能移动。',
  ],
  [
    '读数时视线正对刻度盘，**估读到 0.1 N**；F₁、F₂ 都不要超过 5 N。',
    '两分力夹角不宜太小或太大（本台取 90°、60°），大小要适中。',
    '两绳方向用两点连线确定；**同一次实验 O 点位置必须不变**。',
  ],
  [
    '一只测力计时必须**仍把结点拉到 O**，不能只拉到附近。',
    '换测力计前先检查零刻度；拉的方向沿 AO 延长线。',
    'F′ 是**实测值**；不要把它和作图画出的 F 弄混。',
  ],
  [
    'F₁、F₂、F 必须用**同一标度**作图；标度要在纸上写明。',
    '误差允许：大小相差 **≤ 5%**、夹角相差 **≤ 5°**；不能写成“完全相等”。',
    '改变 F₁、F₂ 的大小和夹角再做两次（至少 2 个方案），避免结论偶然。',
  ],
]

const CONCLUSION = [
  '两次都把结点拉到**同一位置 O**：橡皮条形变相同 → 作用效果相同，这就是**等效替代法**。',
  '两个互成角度的力 F₁、F₂ 共同作用，结点到达 O：**F₁ = 3.0 N、F₂ = 4.0 N**，并记下 O 点与两绳方向。',
  '一个力 **F′ = 5.0 N** 把结点拉到同一位置 O，效果与两个力共同作用相同 → **F′ 就是合力（实测值）**。',
  '平行四边形对角线 **F（作图）** 与 **F′（实测）** 大小相等、方向相同 → 验证了**力的平行四边形定则**。',
]

const HANDS_ON = {
  goal: '自己选方案（分力大小、夹角）：两只测力计把结点拉到 O → 一只测力计拉回同一位置 O → 作平行四边形，比较 F 与 F′；至少 2 个不同方案验证成立。',
  apparatus: ['方木板', '白纸 + 图钉', '橡皮条（带小圆环）', '细绳套 ×2', '弹簧测力计 ×2（0–5 N）'],
  steps: [
    '按顺序装 4 件：木板与白纸 → 橡皮条 → 两个细绳套 → 两只弹簧测力计。',
    '选方案 A / B / C（改变 F₁、F₂ 大小和夹角），点「① 两力拉结点到 O」：记 F₁、F₂ 与两绳方向。',
    '点「② 一力拉回 O」：一只测力计把结点拉回同一位置 O，读 F′。',
    '点「③ 作平行四边形对比」：按标度作 F₁、F₂ → 虚线补全 → 对角线 F → 比较 F 与 F′。',
    '换另一个方案重做一次，至少 2 个方案后点「✓ 得出结论」。',
  ],
  note: '误差允许：ΔF/F ≤ 5%、Δθ ≤ 5°；同一方案重复对比只记一次。',
}

/* ================================================================== */
/* 通用小工具                                                          */
/* ================================================================== */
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

/* ================================================================== */
/* 左侧演示区：NB 同款器材（深灰暗场圆角框 + rig 缩放映射）             */
/* ================================================================== */
function drawStage(ctx, fn) {
  ctx.save()
  rr(ctx, -344, -122, 362, 238, 12)
  ctx.clip()
  const g = ctx.createLinearGradient(0, -122, 0, 116)
  g.addColorStop(0, '#3A4046')
  g.addColorStop(0.55, '#30363B')
  g.addColorStop(1, '#262B30')
  ctx.fillStyle = g
  ctx.fillRect(-344, -122, 362, 238)
  ctx.translate(VIEW.tx, VIEW.ty)
  ctx.scale(VIEW.k, VIEW.k)
  fn()
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(38,50,56,0.22)'
  ctx.lineWidth = 1.3
  rr(ctx, -344, -122, 362, 238, 12)
  ctx.stroke()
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

/* 左侧演示区底部公式板（x −342..18，y 118..182） */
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

/* ---------------- 放大的读数牌（设计坐标，压在演示区右上深色空区） ---------------- */
const RC = { x: -146, y: -116, w: 158 }

function readCard0(ctx, instCnt) {
  const { x, y, w } = RC
  const h = 112
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#FFB74D', lw: 1.3 })
  txt(ctx, '🧰 器材与关键点', x + 9, y + 12.5, { color: '#78909C', fs: 8.8, weight: 800 })
  const rows = [
    [instCnt >= 1, '🧷 白纸四角钉图钉'],
    [instCnt >= 2, '🟠 橡皮条 A 端固定'],
    [instCnt >= 3, '🪢 结点自然位置 O₀'],
    [instCnt >= 4, '🔢 两测力计 0–5 N · 校零'],
  ]
  rows.forEach(([on, s], i) => {
    txt(ctx, s, x + 9, y + 30 + i * 16.5, { color: on ? '#263238' : '#B0BEC5', fs: 9.2, weight: 800 })
  })
  txt(ctx, '分度 0.2 N · 读数到 0.1 N', x + 9, y + 97, { color: '#90A4AE', fs: 7.8, weight: 700 })
}

function readCard1(ctx, p, tDone) {
  const { x, y, w } = RC
  const h = 104
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#FFB74D', lw: 1.3 })
  txt(ctx, '两只测力计读数', x + 9, y + 12.5, { color: '#78909C', fs: 8.6, weight: 800 })
  txt(ctx, `F₁ = ${(SA.F1 * p).toFixed(1)} N`, x + 9, y + 30, { color: COL.orange, fs: 12.6, weight: 900, font: MONO })
  txt(ctx, `F₂ = ${(SA.F2 * p).toFixed(1)} N`, x + 9, y + 47, { color: COL.teal, fs: 12.6, weight: 900, font: MONO })
  txt(ctx, '两绳夹角 φ = 90°', x + 9, y + 64, { color: '#455A64', fs: 9.4, weight: 800 })
  txt(ctx, tDone ? '✓ 已描下 O 点与两绳方向' : '结点向 O 移动中…', x + 9, y + 80, { color: tDone ? '#2E7D32' : '#FB8C00', fs: 9.0, weight: 800 })
  txt(ctx, '分度 0.2 N · 估读到 0.1 N', x + 9, y + 94, { color: '#90A4AE', fs: 7.8, weight: 700 })
}

function readCard2(ctx, p, tDone) {
  const { x, y, w } = RC
  const h = 108
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#EF9A9A', lw: 1.3 })
  txt(ctx, '一只测力计（等效替代）', x + 9, y + 12.5, { color: '#78909C', fs: 8.6, weight: 800 })
  txt(ctx, `F′ = ${(SA.Fp * p).toFixed(1)} N`, x + 9, y + 32, { color: COL.red, fs: 16.5, weight: 900, font: MONO })
  txt(ctx, '实测合力 · 沿 AO 延长线向下', x + 9, y + 51, { color: '#455A64', fs: 8.8, weight: 800 })
  txt(ctx, tDone ? '✓ 结点仍回到 O：效果相同' : '结点向 O 移动中…', x + 9, y + 68, { color: tDone ? '#2E7D32' : '#FB8C00', fs: 9.0, weight: 800 })
  txt(ctx, 'F′ 是实验测得的合力', x + 9, y + 84, { color: '#607D8B', fs: 8.4, weight: 700 })
  txt(ctx, '不是作图得到的 F', x + 9, y + 97, { color: '#90A4AE', fs: 8.0, weight: 700 })
}

function readCard3(ctx, dp, diagDone) {
  const { x, y, w } = RC
  const h = 112
  card(ctx, x, y, w, h, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: diagDone ? '#66BB6A' : '#CE93D8', lw: 1.3 })
  txt(ctx, '对比：F（作图）与 F′（实测）', x + 9, y + 12, { color: '#78909C', fs: 8.6, weight: 800 })
  txt(ctx, `F（作图）= ${dp >= 0.78 ? `${SA.F.toFixed(2)} N` : '…'}`, x + 9, y + 29, { color: COL.purple, fs: 11.2, weight: 900, font: MONO })
  txt(ctx, `F′（实测）= ${SA.Fp.toFixed(1)} N`, x + 9, y + 45, { color: COL.red, fs: 11.2, weight: 900, font: MONO })
  if (diagDone) {
    txt(ctx, 'ΔF/F = 0.0% ≤ 5% ✓', x + 9, y + 63, { color: '#1B5E20', fs: 9.2, weight: 800, font: MONO })
    txt(ctx, 'Δθ = 0° ≤ 5° ✓', x + 9, y + 78, { color: '#1B5E20', fs: 9.2, weight: 800, font: MONO })
    txt(ctx, '✓ 大小相等、方向相同', x + 9, y + 96, { color: '#1B5E20', fs: 9.4, weight: 900 })
  } else {
    txt(ctx, dp >= 0.55 ? '正在补全平行四边形…' : '正在画 F₁、F₂ 的图示…', x + 9, y + 66, { color: '#FB8C00', fs: 9.0, weight: 800 })
    txt(ctx, '同一标度 1 N = 32 px', x + 9, y + 84, { color: '#90A4AE', fs: 8.2, weight: 700 })
    txt(ctx, '作图后自动与 F′ 比较', x + 9, y + 98, { color: '#90A4AE', fs: 8.0, weight: 700 })
  }
}

/* ---------------- 面板基础（右侧 x 26..336） ---------------- */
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
function rowBox(ctx, x, y, w, h, lit, accent, main, sub) {
  box(ctx, x, y, w, h, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.5 : 1.1, r: 8 })
  if (lit) { rr(ctx, x, y + 5, 3.6, h - 10, 1.8); ctx.fillStyle = accent; ctx.fill() }
  txt(ctx, main, x + 11, y + 14, { color: lit ? '#263238' : '#90A4AE', fs: fitTxt(ctx, main, w - 22, 10.6, 800), weight: 800 })
  if (sub) txt(ctx, sub, x + 11, y + h - 10, { color: lit ? '#607D8B' : '#B0BEC5', fs: fitTxt(ctx, sub, w - 22, 8.8, 700), weight: 700 })
}
function rowBig(ctx, x, y, w, h, lit, accent, main, sub, val) {
  box(ctx, x, y, w, h, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.6 : 1.1, r: 9 })
  if (lit) { rr(ctx, x, y + 6, 4, h - 12, 2); ctx.fillStyle = accent; ctx.fill() }
  txt(ctx, main, x + 12, y + 16, { color: lit ? '#263238' : '#90A4AE', fs: 11.2, weight: 900, font: FONT })
  txt(ctx, sub, x + 12, y + 34, { color: lit ? '#546E7A' : '#B0BEC5', fs: fitTxt(ctx, sub, w - 100, 8.8, 700), weight: 700 })
  const has = val && val !== '—'
  txt(ctx, val || '—', x + w - 11, y + h - 14, { color: lit && has ? accent : '#B0BEC5', fs: has ? 16.5 : 13, weight: 900, align: 'right', font: MONO })
}
function noteBox(ctx, x, y, w, h, title, lines, { fill = '#F8FAFC', stroke = '#E3EAF2', color = '#546E7A', titleColor = '#37474F' } = {}) {
  box(ctx, x, y, w, h, { fill, stroke, lw: 1.1, r: 8 })
  if (title) txt(ctx, title, x + 9, y + 13, { color: titleColor, fs: 9.2, weight: 900 })
  lines.forEach((ln, i) => {
    const fs = fitTxt(ctx, ln, w - 18, 8.8, 700)
    txt(ctx, ln, x + 9, y + (title ? 29 : 15) + i * 15, { color, fs, weight: 700 })
  })
}

/* ================================================================== */
/* ① 器材与固定                                                        */
/* ================================================================== */
function drawStep0(ctx, t) {
  const instCnt = S0_MARKS.filter((m) => t >= m).length
  drawStage(ctx, () => {
    drawPrBoard(ctx, { paper: instCnt >= 1, pins: instCnt >= 1 })
    if (instCnt >= 2) {
      drawPrBand(ctx, PR_O0, { pin: true })
      pillTag(ctx, 'A（固定端）', PR_A.x + 13, PR_A.y - 13, { color: '#BF360C', fs: 9.4, stroke: '#FFCC80' })
      if (instCnt < 4) pillTag(ctx, 'O₀（自然位置）', PR_O0.x + 17, PR_O0.y + 2, { color: '#37474F', fs: 9.2, stroke: '#B0BEC5' })
    }
    if (instCnt >= 3) {
      drawPrString(ctx, PR_O0.x, PR_O0.y, PR_O0.x + SA.d1.x * 46, PR_O0.y + SA.d1.y * 46)
      drawPrString(ctx, PR_O0.x, PR_O0.y, PR_O0.x + SA.d2.x * 46, PR_O0.y + SA.d2.y * 46)
    }
    if (instCnt >= 4) {
      drawPrTrial(ctx, { planId: 'A', knot: PR_O0, read1: 0, read2: 0, scales: 'both', showBoard: false, showBand: false })
      drawPrTargetO(ctx)
    }
  })
  let badge
  let tone
  if (instCnt === 0) { badge = '🤔 先看器材：怎样才算“两次的作用效果相同”？'; tone = 'info' }
  else if (instCnt < 4) { badge = `🧰 装配 ${instCnt}/4：${['铺白纸、图钉钉四角', '橡皮条 A 端图钉固定', '结点上系两个细绳套', '挂两只测力计并校零'][instCnt - 1]}`; tone = 'calc' }
  else { badge = '✓ 器材就位：两次都把结点拉到同一位置 O（等效替代）'; tone = 'good' }
  leftBadge(ctx, badge, tone)
  readCard0(ctx, instCnt)

  const { x, w, y0 } = panelHead(ctx, '① 器材与固定', '认识器材 · 明确：两次都把结点拉到同一位置 O')
  const rows = [
    [instCnt >= 1, COL.blue, '方木板 + 白纸：四角用图钉钉牢', '笔迹、O 点、细绳方向都描在这张白纸上'],
    [instCnt >= 2, COL.orange, '橡皮条一端固定在 A 点', '另一端系小圆环（结点）+ 两个细绳套'],
    [instCnt >= 3, COL.teal, '两只弹簧测力计：0–5 N、分度 0.2 N', '读数估读到 0.1 N；拉前校零，拉时与木板平行'],
    [instCnt >= 4, COL.purple, '关键：两次都把结点拉到同一位置 O', '橡皮条形变相同 → 作用效果相同（等效替代法）'],
  ]
  rows.forEach(([lit, accent, main, sub], i) => rowBox(ctx, x, y0 + i * 47, w, 40, lit, accent, main, sub))
  noteBox(ctx, x, y0 + 4 * 47 + 4, w, 94, '🎯 为什么要“同一位置 O”？', [
    '① 橡皮条伸长到同一位置 → 形变相同 → 效果相同',
    '② 一只测力计也把结点拉到 O，它的读数就是 F′',
    '③ 所以先描下 O 点，换测力计时对准 O 拉',
  ], { fill: '#FFF8E1', stroke: '#FFE082', color: '#6A4A12', titleColor: '#8A5A00' })
  plate(ctx, ['器材：木板 + 白纸 + 橡皮条 + 两绳套 + 两测力计', '关键：两次都把结点拉到同一位置 O（等效替代法）'], 'info')
  drawBottom(ctx, footText(0, t), instCnt >= 4 ? 'good' : 'info')
}

/* ================================================================== */
/* ② 两力拉 O                                                          */
/* ================================================================== */
function drawStep1(ctx, t) {
  const p = easeOut(clamp01((t - S1_P0) / ANIM))
  const tDone = t >= S1_P0 + ANIM
  drawStage(ctx, () => {
    const knot = { x: PR_O0.x, y: lerp(PR_O0.y, PR_O.y, p) }
    drawPrTrial(ctx, {
      planId: 'A', knot, read1: SA.F1 * p, read2: SA.F2 * p, scales: 'both',
      rays: tDone ? 1 : 0, oMark: tDone, target: !tDone && t >= S1_P0,
    })
  })
  let badge
  let tone
  if (t < S1_P0) { badge = '🤔 两只测力计互成角度拉：结点会被拉到哪？'; tone = 'info' }
  else if (!tDone) { badge = '两只测力计互成角度拉橡皮条：结点从 O₀ 移向 O…'; tone = 'calc' }
  else { badge = '✓ 结点到达 O：F₁ = 3.0 N，F₂ = 4.0 N，两绳夹角 90°'; tone = 'good' }
  leftBadge(ctx, badge, tone)
  readCard1(ctx, p, tDone)

  const { x, w, y0 } = panelHead(ctx, '② 两力拉结点到 O', '记录：O 点位置 · 两绳方向 · F₁、F₂ 读数')
  rowBig(ctx, x, y0, w, 52, t >= S1_P0, COL.orange, 'F₁（左测力计）', '沿左绳方向 · 竖直方向左偏 53.13°', tDone ? '3.0 N' : '—')
  rowBig(ctx, x, y0 + 58, w, 52, tDone, COL.teal, 'F₂（右测力计）', '沿右绳方向 · 竖直方向右偏 36.87°', tDone ? '4.0 N' : '—')
  rowBox(ctx, x, y0 + 118, w, 40, tDone, COL.blue, '描下结点位置 O', '换一只测力计拉时，结点还要回到这里')
  rowBox(ctx, x, y0 + 164, w, 40, tDone, COL.purple, '记下两条细绳的方向', '沿细绳描两点 → 过 O 作直线，确定 F₁、F₂ 的方向')
  noteBox(ctx, x, y0 + 212, w, 74, '📌 读数与记录要点', [
    '读数时视线正对刻度盘，估读到 0.1 N',
    '两个力都作用在结点上（共点力），图示都从 O 起',
    '测力计轴线与细绳共线，并与木板平面平行',
  ])
  plate(ctx, tDone
    ? ['F₁ = 3.0 N（左）· F₂ = 4.0 N（右）· 夹角 90°', '已记下：O 点位置 + 两条细绳的方向 + 两个读数']
    : ['两只测力计互成角度拉橡皮条…', '结点从自然位置 O₀ 向 O 移动，读出 F₁、F₂'], tDone ? 'calc' : 'info')
  drawBottom(ctx, footText(1, t), tDone ? 'good' : 'info')
}

/* ================================================================== */
/* ③ 一力拉回 O                                                        */
/* ================================================================== */
function drawStep2(ctx, t) {
  const p = easeOut(clamp01((t - S2_P0) / ANIM))
  const tDone = t >= S2_P0 + ANIM
  const fpArrow = clamp01((t - 2.7) / 0.6)
  drawStage(ctx, () => {
    const knot = { x: PR_O0.x, y: lerp(PR_O0.y, PR_O.y, p) }
    drawPrTrial(ctx, {
      planId: 'A', knot, readFp: SA.Fp * p, scales: 'single',
      rays: tDone ? 2 : 1, oMark: true, fpArrow, target: !tDone && t >= S2_P0,
    })
  })
  let badge
  let tone
  if (t < S2_P0) { badge = '🤔 换一只测力计：怎样才能让它和两个力的效果相同？'; tone = 'info' }
  else if (!tDone) { badge = '一只测力计沿 AO 延长线拉：结点从 O₀ 回到 O…'; tone = 'calc' }
  else { badge = '✓ 结点回到同一位置 O：F′ = 5.0 N（实测），效果相同'; tone = 'good' }
  leftBadge(ctx, badge, tone)
  readCard2(ctx, p, tDone)

  const { x, w, y0 } = panelHead(ctx, '③ 一个测力计拉回 O', '等效替代：一个力产生与两个力相同的作用效果')
  rowBig(ctx, x, y0, w, 52, t >= S2_P0, COL.red, 'F′（一只测力计）', '沿 AO 延长线竖直向下 · 结点仍到 O', tDone ? '5.0 N' : '—')
  rowBox(ctx, x, y0 + 58, w, 40, tDone, COL.green, '结点仍回到 O 点', '橡皮条形变与 F₁、F₂ 共同作用时完全相同')
  rowBox(ctx, x, y0 + 104, w, 40, tDone, COL.red, 'F′ 是实验测得的合力', '大小 5.0 N，方向竖直向下（沿 AO 延长线）')
  noteBox(ctx, x, y0 + 152, w, 88, '💡 等效替代法', [
    '两个力 F₁、F₂ 共同作用 → 结点到 O',
    '一个力 F′ 单独作用 → 结点也到 O',
    '⇒ F′ 与 F₁、F₂ 的合力等效（实测值）',
  ], { fill: '#FFF3E0', stroke: '#FFCC80', color: '#8A4B08', titleColor: '#E65100' })
  plate(ctx, tDone
    ? ['一个力 F′ = 5.0 N 等效替代两个力 F₁、F₂', 'F′ 沿 AO 延长线向下 · 结点两次都在同一位置 O']
    : ['改用一只测力计，沿 AO 延长线拉…', '目标：仍把结点拉到同一位置 O'], tDone ? 'good' : 'info')
  drawBottom(ctx, footText(2, t), tDone ? 'good' : 'info')
}

/* ================================================================== */
/* ④ 作平行四边形对比                                                  */
/* ================================================================== */
function drawStep3(ctx, t) {
  const dp = clamp01((t - S3_P0) / S3_SPAN)
  const diagDone = dp >= 1
  drawStage(ctx, () => {
    drawPrTrial(ctx, {
      planId: 'A', knot: PR_O, scales: 'none', rays: 2, oMark: true, fpArrow: 1,
      diag: { p: dp }, showAngle: t >= S3_P0,
    })
  })
  let badge
  let tone
  if (t < S3_P0) { badge = '🤔 以 F₁、F₂ 为邻边作平行四边形，对角线 F 与 F′ 相等吗？'; tone = 'info' }
  else if (!diagDone) { badge = '按标度作图：F₁、F₂ 图示 → 虚线补全平行四边形 → 对角线 F…'; tone = 'calc' }
  else { badge = '✓ F = 5.00 N 与 F′ = 5.0 N 重合：大小相等、方向相同'; tone = 'good' }
  leftBadge(ctx, badge, tone)
  readCard3(ctx, dp, diagDone)

  const { x, w, y0 } = panelHead(ctx, '④ 作平行四边形对比', '标度 1 N = 32 px · 对角线 F（作图）与 F′（实测）重合')
  const rows = [
    [t >= S3_P0, COL.orange, '① 选标度，从 O 画出 F₁、F₂ 的图示', '同一标度：1 N 用同一段长度表示（本台 1 N = 32 px）'],
    [t >= S3_P0 + 1.4, COL.purple, '② 以 F₁、F₂ 为邻边补全平行四边形', '过 F₁、F₂ 末端分别作对方的平行线（虚线），交于一点'],
    [t >= S3_P0 + 2.4, COL.purple, '③ 对角线就是合力 F（作图值）', 'F = 5.00 N，方向竖直向下，与 AO 延长线重合'],
    [diagDone, COL.green, '④ 比较 F 与 F′（实测）', 'ΔF/F = 0.0% ≤ 5%、Δθ = 0° ≤ 5% → 在误差允许范围内相等 ✓'],
  ]
  rows.forEach(([lit, accent, main, sub], i) => rowBox(ctx, x, y0 + i * 48, w, 42, lit, accent, main, sub))
  // 易错提醒：逐条亮出
  const ny = y0 + 4 * 48 + 2
  const nh = 94
  box(ctx, x, ny, w, nh, { fill: '#FFF8E1', stroke: '#FFE082', lw: 1.1, r: 8 })
  txt(ctx, '⚠ 易错提醒（逐条亮出）', x + 9, ny + 13, { color: '#8A5A00', fs: 9.2, weight: 900 })
  S3_ERR.forEach((ln, i) => {
    const on = t >= 4.8 + i * 1.3
    if (on) txt(ctx, ln, x + 9, ny + 33 + i * 19, { color: '#6A4A12', fs: fitTxt(ctx, ln, w - 18, 8.8, 700), weight: 700 })
    else {
      txt(ctx, '· · ·', x + 9, ny + 33 + i * 19, { color: '#B0BEC5', fs: 8.8, weight: 700 })
    }
  })
  plate(ctx, ['F（作图）= 5.00 N · F′（实测）= 5.0 N', '大小相等、方向相同 → 验证力的平行四边形定则', '方法：等效替代法（两次都把结点拉到同一位置 O）'], 'good')
  drawBottom(ctx, footText(3, t), diagDone ? 'good' : 'info')
}

/* ---------------- 底部口径条文字 ---------------- */
function footText(step, t) {
  if (step === 0) {
    if (t < S0_MARKS[0]) return '先看器材：方木板 · 白纸 · 图钉 · 橡皮条（小圆环）· 两个细绳套 · 两只弹簧测力计 · 刻度尺 · 铅笔'
    if (t < S0_MARKS[1]) return '把白纸铺在方木板上，四角用图钉钉牢'
    if (t < S0_MARKS[2]) return '橡皮条一端用图钉固定在 A 点，另一端是小圆环（结点），自然伸长到 O₀'
    if (t < S0_MARKS[3]) return '在结点上系两个细绳套，测力计的挂钩就钩在绳套上'
    return '两只测力计先校零：量程 0–5 N，分度 0.2 N，读数估读到 0.1 N；两次都把结点拉到同一位置 O'
  }
  if (step === 1) {
    if (t < S1_P0) return '两只测力计互成角度拉橡皮条，使结点到达位置 O：F₁ = 3.0 N、F₂ = 4.0 N，夹角 90°'
    if (t < S1_P0 + ANIM) return '两只测力计互成角度拉橡皮条，结点从 O₀ 移到 O…'
    return '读数：F₁ = 3.0 N、F₂ = 4.0 N（估读到 0.1 N）；描下 O 点位置，记下两条细绳的方向'
  }
  if (step === 2) {
    if (t < S2_P0) return '只用一只测力计，把结点拉到同一位置 O：它的读数 F′ 就是合力（实测值）'
    if (t < S2_P0 + ANIM) return '一只测力计沿 AO 延长线拉橡皮条，结点从 O₀ 回到 O…'
    return 'F′ = 5.0 N，方向沿 AO 延长线竖直向下；结点仍在 O → 与两个力共同作用效果相同'
  }
  if (t < S3_P0) return '在白纸上按标度作 F₁、F₂ 的图示 → 虚线补全平行四边形 → 对角线 F → 与实测 F′ 比较'
  if (t < S3_P0 + S3_SPAN) return '正在作图：F₁、F₂ 图示 → 虚线补全平行四边形 → 对角线 F…'
  return 'F（作图）= 5.00 N 与 F′（实测）= 5.0 N 重合：ΔF/F = 0.0% ≤ 5%、Δθ = 0° ≤ 5° → 验证了力的平行四边形定则'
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

function drawScene(ctx, step, t, clock) {
  fillBg(ctx, '#EEF3F8')
  drawTopBar(ctx, TOP_TITLE[step], STEPS.map((x) => x.short), step, RIGHT_TIP[step])
  if (step === 0) drawStep0(ctx, t)
  else if (step === 1) drawStep1(ctx, t)
  else if (step === 2) drawStep2(ctx, t)
  else drawStep3(ctx, t, clock)
}

function demoState(step, t, run) {
  const done = run && t >= DUR[step]
  return { done }
}

/* ================================================================== */
export default function ParallelogramRuleScene() {
  const [compact, setCompact] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900)
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => {
      setCompact(window.innerWidth <= 900)
      setPortrait(window.innerWidth <= 900 && window.innerHeight > window.innerWidth)
    }
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  // eslint-disable-next-line no-unused-vars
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
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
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
      drawScene(ctx, s.step, s.t, now / 1000)
      ctx.restore()

      if (s.run && st.done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      // 每 0.1 s 或状态切换时刷新右侧栏：画布与 DOM 同帧同值
      const key = `${s.step}|${st.done ? 1 : 0}|${Math.floor(s.t * 10)}`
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
    '▶ 演示：装配 4 件器材，认准 A、O₀ 与目标 O',
    '▶ 演示：两只测力计互成 90° 拉结点到 O，读 F₁、F₂',
    '▶ 演示：一只测力计拉回同一位置 O，读 F′',
    '▶ 演示：作平行四边形对比 F 与 F′，三条易错提醒',
  ]
  const PRIMARY_RUN = [
    '正在演示：装配器材（木板白纸 → 橡皮条 → 绳套 → 测力计）…',
    '正在演示：两只测力计拉结点到 O，读数并描方向…',
    '正在演示：一只测力计拉回 O，读 F′…',
    '正在演示：作 F₁、F₂ 图示与平行四边形，对比 F 与 F′…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const t = s.t
  const instCnt = S0_MARKS.filter((m) => t >= m).length
  const p1 = easeOut(clamp01((t - S1_P0) / ANIM))
  const t1Done = t >= S1_P0 + ANIM
  const p2 = easeOut(clamp01((t - S2_P0) / ANIM))
  const t2Done = t >= S2_P0 + ANIM
  const dp = clamp01((t - S3_P0) / S3_SPAN)
  const diagDone = dp >= 1

  let liveItems
  if (step === 0) {
    liveItems = [
      ['当前步骤', instCnt === 0 ? '看器材' : instCnt < 4 ? `装配 ${instCnt}/4` : '器材就位 ✓', instCnt >= 4 ? COL.green : COL.orange],
      ['结点位置', '自然位置 O₀', COL.blue],
      ['关键', '两次都要到 O', COL.green],
    ]
  } else if (step === 1) {
    liveItems = [
      ['结点状态', t1Done ? '到达 O ✓' : t >= S1_P0 ? '移动中…' : '自然位置 O₀', t1Done ? COL.green : COL.orange],
      ['F₁ 读数', `${(SA.F1 * p1).toFixed(1)} N`, COL.orange],
      ['F₂ 读数', `${(SA.F2 * p1).toFixed(1)} N`, COL.teal],
    ]
  } else if (step === 2) {
    liveItems = [
      ['结点状态', t2Done ? '回到 O ✓' : t >= S2_P0 ? '移动中…' : '自然位置 O₀', t2Done ? COL.green : COL.orange],
      ['F′ 实测', `${(SA.Fp * p2).toFixed(1)} N`, COL.red],
      ['效果', t2Done ? '与两力相同' : '—', COL.green],
    ]
  } else {
    liveItems = [
      ['作图进度', diagDone ? '完成 ✓' : `${Math.round(dp * 100)}%`, COL.purple],
      ['F（作图）', dp >= 0.78 ? '5.00 N' : '—', COL.purple],
      ['比较结果', diagDone ? '与 F′ 重合 ✓' : '—', COL.green],
    ]
  }

  const footNote = compact
    ? '口径：F₁ = 3.0 N、F₂ = 4.0 N 互成 90° → F = 5.00 N；F′ = 5.0 N；ΔF/F 0.0%、Δθ 0°（≤5%、≤5°）'
    : '口径：方案 A — F₁ = 3.0 N（竖直方向左偏 53.13°）、F₂ = 4.0 N（右偏 36.87°），互成 90°，水平分量恰好抵消，合力与 F′ 均沿 AO 延长线竖直向下；F = √(F₁² + F₂² + 2F₁F₂cosφ) = 5.00 N，单测力计读数按 0.1 N 估读 F′ = 5.0 N；标度 1 N = 32 px；误差允许 ΔF/F ≤ 5%、Δθ ≤ 5°；Tab2 可换方案 A/B/C，至少 2 个不同方案验证。'
  const title = '验证力的平行四边形定则'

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
        <NbParallelogramLab key={labKey} />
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
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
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
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null) }}>{compact ? '验证力的平行四边形定则' : '⚙️ 验证力的平行四边形定则'}</div>
                <div style={styles.panelSub}>{compact ? '木板 · 橡皮条 · 两测力计 · 等效替代' : '方木板 + 白纸 + 橡皮条 + 两只测力计 + 作图对比'}</div>
              </div>
              <span style={styles.badge}>高一必修一</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 9.2 : 11, whiteSpace: compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis' }}>{v}</b>
                </div>
              ))}
            </div>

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
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#EEF3F8', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 9.8, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64', whiteSpace: 'pre-wrap' },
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