/**
 * SpringForceScene.jsx — 探究弹力和弹簧伸长关系（力学第 14 项 · 高中力学 · 必修一）
 *
 * 【样板结构】SceneShell 双 Tab：
 *   Tab1「📊 实验演示」：四步演示（对标抖音同知识点优秀视频：钩子问题 → 演示 → 读数/作图 → 结论）
 *     ① 器材与操作：先测原长（竖直悬挂、不挂钩码，指针 7.00 cm），刻度尺竖直贴近、估读到 0.01 cm；逐只挂钩码看指针下移
 *     ② 挂钩码、读数：1→5 只钩码（F = 0.5…2.5 N），l = 9.00…17.00 cm，x = l − l₀ = 2.00…10.00 cm
 *     ③ 作 F-x 图像：逐点描点 → 过原点直线 → 斜率三角形 Δx = 4.00 cm、ΔF = 1.0 N → k = ΔF/Δx = 25.0 N/m → F = kx
 *     ④ 易错辨析：A 原长取法（水平原长当 l₀）/ B 超过弹性限度钩码越多越好 / C 单位 N/cm 与 N/m
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbSpringForceLab（NB 同款写实实验台：4 件装配 → 测原长 → 挂/取钩码 → 读数记录 → 作 F-x 图像 → 结论闸门）
 * 口径全部来自 springForceModel.js；画法来自 springForceRig.js（与 Tab2 共用同一套 NB 同款器材，设计坐标 720×480 原点居中）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbSpringForceLab from './NbSpringForceLab'
import {
  readingCm, forceN, rowFor, L0_CM, SPRING_K, HOOKS_LIST, MAX_HOOKS, fmtL, fmtX, fmtF,
} from './springForceModel'
import { drawSfApparatus, drawSfGraph, SF_ALL_ON } from './springForceRig'
import { card, txt, rr, tagC, FONT, MONO } from './densityRig'

const DESIGN_W = 720
const DESIGN_H = 480

/* Tab1 左侧演示区（x −344..18，y −122..116）映射 rig 坐标（k = 0.55，整台器材含 5 只钩码全在框内） */
const VIEW = { k: 0.55, tx: -167, ty: -98 }
const GRAPH_FRAME = { x: -342, y: -122, w: 360, h: 238 }
const ANIM = 0.6

const COL = {
  orange: '#E65100',
  orangeLt: '#FB8C00',
  blue: '#1565C0',
  teal: '#00897B',
  green: '#2E7D32',
  purple: '#6A1B9A',
  red: '#C62828',
}

const ALL_ROWS = HOOKS_LIST.map((n) => rowFor(n))
const DUR = [6.6, 7.5, 6.9, 7.8]

/* ① 器材与操作 */
const S0_MARKS = [1.5, 3.1, 4.7]
/* ② 挂钩码、读数 */
const S1_MARKS = [0.5, 1.9, 3.3, 4.7, 6.1]
const S1_ACCENT = [COL.blue, COL.teal, COL.orange, COL.purple, COL.green]
/* ③ F-x 图像 */
const S2_P0 = 0.8
const S2_SPAN = 5.2
/* ④ 易错辨析 */
const S3_SD = 2.6
const S3 = [
  {
    tag: '误区 A', short: 'A', accent: '#C62828',
    q: '把弹簧水平放在桌面上测的原长当作 l₀？',
    ans: '✗ 必须测竖直悬挂、不挂钩码时的原长 l₀。',
    body: '水平放置时弹簧不受自身重力，测得的原长偏短；本实验要测竖直悬挂、不挂钩码稳定时指针的读数 l₀ = 7.00 cm。若误用水平原长，F-x 图线将不过原点（斜率 k 不变）。',
    calc: '竖直悬挂、不挂钩码：l₀ = 7.00 cm\nx = l − l₀（伸长量，不是 l）\n误把 l 当 x → 图线不过原点',
    tip: '记住：l₀ 取竖直悬挂、不挂钩码时的读数',
    negBadge: '🤔 误区 A：原长 l₀ 可以水平测量吗？',
    posBadge: '✗ 要竖直悬挂、不挂钩码时读 l₀ = 7.00 cm',
    plate: ['l₀ = 竖直悬挂、不挂钩码时的读数 7.00 cm', 'x = l − l₀：伸长量不是弹簧长度 l'],
  },
  {
    tag: '误区 B', short: 'B', accent: '#E65100',
    q: '钩码挂得越多越好，超过弹性限度也没关系？',
    ans: '✗ 必须在弹性限度内：本台最多 5 只（x ≤ 10.00 cm）。',
    body: '超过弹性限度后弹簧发生塑性形变，撤去钩码也不能恢复原长，弹力与伸长量不再成正比，F-x 图线末端会弯曲，胡克定律不再成立。',
    calc: '弹性限度：x_max = 12.00 cm\n5 只钩码：F = 2.5 N，x = 10.00 cm < 12 cm ✓\n超过 12 cm：F-x 图线弯曲，k 不再恒定',
    tip: '记住：在弹性限度内挂钩码，形变才能完全恢复',
    negBadge: '🤔 误区 B：钩码挂得越多越好吗？',
    posBadge: '✗ 必须在弹性限度内：最多 5 只，x ≤ 10.00 cm',
    plate: ['弹性限度内：F = kx 成立，图线是直线', '本台 5 只钩码：x = 10.00 cm < 12.00 cm ✓'],
  },
  {
    tag: '误区 C', short: 'C', accent: '#6A1B9A',
    q: '算出 k = 0.25 N/cm，就说 k = 0.25 N/m？',
    ans: '✗ cm 要化成 m：0.25 N/cm = 25.0 N/m。',
    body: '斜率 ΔF/Δx 若用 N/cm，数值 0.25 表示每伸长 1 cm 弹力增加 0.25 N；1 m = 100 cm，所以 k = 0.25 N/cm × 100 = 25.0 N/m。代入公式前先统一单位。',
    calc: 'Δx = 4.00 cm = 0.04 m，ΔF = 1.0 N\nk = 1.0 N ÷ 0.04 m = 25.0 N/m\n= 1.0 N ÷ 4.00 cm = 0.25 N/cm（×100）',
    tip: '记住：cm 化成 m 要 ÷100；0.25 N/cm = 25.0 N/m',
    negBadge: '🤔 误区 C：0.25 N/cm 就是 k = 0.25 N/m？',
    posBadge: '✗ cm 化成 m：0.25 N/cm = 25.0 N/m',
    plate: ['1 m = 100 cm：k = 0.25 N/cm × 100 = 25.0 N/m', 'k = ΔF/Δx = 1.0 N ÷ 0.04 m = 25.0 N/m'],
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
  purpose: '探究**弹簧弹力 F** 与**伸长量 x** 的关系：测出多组 (x, F)，作 **F-x 图像**，求劲度系数 **k**。',
  principle: '在**弹性限度**内：**F = kx**，伸长量 **x = l − l₀**（指针读数 l − 原长 l₀）。\n**F-x 图像**是**过原点**的倾斜直线 → F 与 x 成**正比**，**斜率 = k**（k = ΔF/Δx）。\n每只钩码 50 g ≈ **0.5 N**；本台 k = **25.0 N/m = 0.25 N/cm**，每挂 1 只伸长 **2.00 cm**。',
  apparatus: '**悬挂横条**、**弹簧**（带指针、挂钩）、**刻度尺**（毫米分度，0 在上）、**钩码 5 只**（50 g/只 ≈ 0.5 N）、**实验桌**。',
}

const STEPS = [
  { short: '① 器材操作', name: '器材与操作' },
  { short: '② 挂钩码读数', name: '挂钩码、读数' },
  { short: '③ F-x 图像', name: '作 F-x 图像求 k' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 器材与操作：为什么要先测竖直悬挂的原长 l₀？',
  '② 挂钩码、读数：伸长量 x 怎样随钩码数变化？',
  '③ 作 F-x 图像：斜率为什么就是劲度系数 k？',
  '④ 易错辨析：原长取法、弹性限度、单位换算',
]
const RIGHT_TIP = ['高一 · 必修一 · 弹力', 'F = kx · x = l − l₀', 'k = 25.0 N/m · 每只 2.00 cm', '3 个常见错误说法']

const STEP_GUIDE = [
  [
    '器材：**悬挂横条**、**弹簧**（带指针、挂钩）、**刻度尺**（毫米分度，0 在上）、**钩码 5 只**（每只 50 g ≈ **0.5 N**）。',
    '**不挂钩码**、弹簧竖直悬挂稳定时，平视指针读刻度尺：**l₀ = 7.00 cm**（这就是原长，不能用水平放置的读数）。',
    '刻度尺**竖直贴近**弹簧但不接触；毫米下再估读一位 → **估读到 0.01 cm**；等弹簧**稳定**后再读数。',
  ],
  [
    '在弹簧下端**逐只挂**钩码（1→5 只）：F = 0.5、1.0、1.5、2.0、2.5 N，每挂一只等弹簧稳定。',
    '读指针示数 l，算伸长量 **x = l − l₀**：挂 1 只 l = **9.00 cm**、x = **2.00 cm**。',
    '依次记录：x = **2.00、4.00、6.00、8.00、10.00 cm**，对应 F = **0.5、1.0、1.5、2.0、2.5 N**；最多 5 只（弹性限度内）。',
  ],
  [
    '建立坐标系：横轴伸长量 **x / cm**，纵轴弹力 **F / N**；把 5 组 (x, F) **逐点描出**。',
    '用直尺把各点连成一条**过原点的倾斜直线**（不在线上的点均匀分布两侧）。',
    '取斜率三角形：Δx = 4.00 cm、ΔF = 1.0 N → **k = ΔF/Δx = 25.0 N/m = 0.25 N/cm**，得 **F = kx**。',
  ],
  [
    '误区 A：l₀ 必须取**竖直悬挂、不挂钩码**时的读数 7.00 cm，不能把水平测的原长当 l₀。',
    '误区 B：必须在**弹性限度内**（本台最多 5 只、x ≤ 10.00 cm），超过后图线弯曲、不再是正比。',
    '误区 C：**cm 化成 m 要 ÷100**；0.25 N/cm = **25.0 N/m**，代入公式前先统一单位。',
  ],
]

const STEP_NOTES = [
  [
    '**先测原长**再挂钩码：原长是弹簧自身竖直悬挂、不挂钩码时的长度。',
    '刻度尺竖直、靠近但不接触弹簧；视线与指针**平视**，不斜视。',
    '整厘米也要写到 0.01 cm：7.00、9.00、11.00 cm；估读到毫米下一位。',
  ],
  [
    '挂上钩码等弹簧**稳定**（不振动）后再读数；不要用手拉弹簧。',
    '伸长量 **x = l − l₀**：代入的是伸长量，不是弹簧长度 l。',
    '每只钩码质量 50 g，g = 10 N/kg → **G = 0.5 N**；单位 N 与 cm 不要混用。',
  ],
  [
    '纵轴 F、横轴 x，标清物理量和**单位**；坐标轴刻度要均匀。',
    '图线要**过原点**（x = 0 时 F = 0），不能连成折线；个别偏离的点舍去或均分两侧。',
    '取三角形求斜率时两直角边尽量**取大**、用坐标轴刻度读数；**cm ÷ 100 化成 m**。',
  ],
  [
    'l₀ 取竖直悬挂、不挂钩码时的读数（不是水平原长，也不是 l）。',
    '弹性限度：超过后弹簧不能恢复原长，F 与 x 不再成正比。',
    '单位：N/cm 数值 ×100 = N/m；Δx 用 m 代入得 N/m。',
  ],
]

const CONCLUSION = [
  '先测**原长**：竖直悬挂、不挂钩码稳定时指针读数 **l₀ = 7.00 cm**；刻度尺竖直贴近，**估读到 0.01 cm**。\n每挂 1 只钩码（**0.5 N**）指针下移 **2.00 cm**：**x = l − l₀**，等稳定再读数。',
  'n 只钩码（F = 0.5n N）→ 伸长量 **x = 2.00n cm**：x = 2.00 / 4.00 / 6.00 / 8.00 / 10.00 cm。\n**F 加倍，x 也加倍** → 弹力与伸长量成**正比**（弹性限度内）。',
  '5 个点在一条**过原点**的倾斜直线上：**F 与 x 成正比**，**斜率 = k**。\n斜率三角形 Δx = 4.00 cm、ΔF = 1.0 N → **k = ΔF/Δx = 25.0 N/m = 0.25 N/cm**；**F = kx**（胡克定律）。',
  '原长取**竖直悬挂、不挂钩码**的读数；钩码不超**弹性限度**（≤5 只）。\n**0.25 N/cm = 25.0 N/m**：cm 化成 m 要 ÷100；F-x 图线过原点、斜率 = k。',
]

const HANDS_ON = {
  goal: '在 NB 同款写实实验台上自己动手：4 件器材按顺序装配（悬挂横条 → 刻度尺 → 弹簧 → 钩码 ×5）；先点「📏 测原长 l₀」（不挂钩码，指针 7.00 cm），再点「＋挂 1 只 / ↩ 取下 1 只」调整钩码数（0–5 只，每只 0.5 N，弹簧带过冲-阻尼伸长），等弹簧稳定后点「📌 读数并记录」（同一组去重）；≥4 组后点「📈 作 F-x 图像」进入坐标纸：逐点描点 → 过原点连线 → 斜率三角形 → 读出 k = 25.0 N/m；最后点「✓ 得出结论」',
  apparatus: [
    '深灰暗场 + 橙木实验桌（NB 封面同款透视桌面、前围板与桌腿）+ 桌上 5 只银色「50g」钩码（未挂在弹簧上时留在桌上）',
    '悬挂横条（橙木条，宽 72 px ≈ 4.5 cm）+ 银色螺旋弹簧（11 圈，线圈随伸长变疏，底钩带指针）',
    '灰色金属刻度尺：竖直紧靠弹簧右侧不接触，0 在上、20 在下，16 px/cm，1 cm 数字 + 0.5 cm 刻度，毫米分度读数估读到 0.01 cm',
    '每只钩码 50 g ≈ 0.5 N（g = 10 N/kg）；挂钩码后指针下移 2.00 cm/只：n 只 → l = 7.00 + 2.00n cm、x = 2.00n cm',
    '橙色水平辅助虚线穿过指针高度 + 读数药丸标签 l₀ / l；右上 2×2 读数牌（钩码 n / 原长 l₀ / 指针读数 l / 伸长量 x）',
    'F-x 坐标纸：横轴 x 0–12 cm（34 px/cm）、纵轴 F 0–3.0 N（72 px/N），数据点 (2.0,0.5)…(10.0,2.5)，过原点橙色直线，斜率三角形 Δx = 4.00 cm、ΔF = 1.0 N，结果卡 k = 25.0 N/m',
  ],
  steps: [
    '按顺序装配 4 件器材（点器材卡或「▶ 装下一件」；顺序不对会有提示，虚线框高亮下一件）',
    '点「📏 测原长 l₀」：不挂钩码时指针读数 7.00 cm，记为 l₀',
    '点「＋挂 1 只」：弹簧过冲-阻尼伸长、指针下移 2.00 cm；等弹簧稳定（状态条提示）后点「📌 读数并记录」',
    '再挂（或取下）钩码到不同只数，重复读数记录，至少测 4 组不同钩码数的数据',
    '数据够 4 组后点「📈 作 F-x 图像」：看坐标纸逐点描点 → 过原点连线 → 斜率三角形；再点「✓ 得出结论」',
  ],
  note: '口径（springForceModel.js 唯一来源）：弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 l₀ = 7.00 cm；每只钩码 50 g，g = 10 N/kg → 0.5 N/只；劲度系数 k = 25 N/m = 0.25 N/cm，每只钩码使弹簧伸长 Δx = F/k = 2.00 cm；n 只钩码（1..5）：F = 0.5n N、l = 7.00 + 2.00n cm、x = l − l₀ = 2.00n cm；弹性限度 x ≤ 12 cm（5 只钩码伸长 10.00 cm 在限度内）。刻度尺 0 在上、毫米分度，读数估读到 0.01 cm；至少 4 组且已作 F-x 图像才能得出结论。器材外形对照 NB 模板页「弹簧伸长量和拉力的关系」封面折算，PPC = 16 px/cm，与 Tab2 同一套画法。',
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

/* 弹簧“过冲-阻尼”伸长动画（与 Tab2 同一曲线） */
function springEase(p) {
  if (p >= 1) return 1
  if (p <= 0) return 0
  return 1 - Math.exp(-5 * p) * Math.cos(p * 2.2 * Math.PI)
}

/* 按时间标记逐只挂钩码：marks 为每次加挂的时刻 */
function seqState(t, marks) {
  let n = 0
  for (let i = 0; i < marks.length; i += 1) {
    const m = marks[i]
    if (t < m) break
    if (t < m + ANIM) {
      const from = readingCm(i)
      const to = readingCm(i + 1)
      return { n: i + 1, pointerCm: from + (to - from) * springEase((t - m) / ANIM), animating: true }
    }
    n = i + 1
  }
  return { n, pointerCm: readingCm(n), animating: false }
}

/* ================================================================== */
/* 左侧演示区：NB 同款器材（深灰暗场圆角框 + rig 缩放映射）             */
/* ================================================================== */
function drawStageRig(ctx, o) {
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
  drawSfApparatus(ctx, { parts: SF_ALL_ON, ...o })
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(38,50,56,0.22)'
  ctx.lineWidth = 1.3
  rr(ctx, -344, -122, 362, 238, 12)
  ctx.stroke()
  ctx.restore()
}

/* 放大的读数牌（设计坐标，压住左侧小药丸不可读的问题） */
function readCard(ctx, l, xval) {
  const bx = -150
  const by = -116
  const bw = 162
  const bh = 54
  card(ctx, bx, by, bw, bh, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#FFB74D', lw: 1.3 })
  txt(ctx, '指针读数 l', bx + 9, by + 12, { color: '#78909C', fs: 8.6, weight: 800 })
  txt(ctx, `l = ${l.toFixed(2)} cm`, bx + bw - 9, by + 12, { color: COL.orange, fs: 10.8, weight: 900, align: 'right', font: MONO })
  txt(ctx, `x = l − l₀ = ${Math.max(0, xval).toFixed(2)} cm`, bx + 9, by + 31, { color: '#1B5E20', fs: 10.2, weight: 800, font: MONO })
  txt(ctx, '估读到 0.01 cm · 视线平视', bx + 9, by + 45, { color: '#90A4AE', fs: 7.8, weight: 700 })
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
  txt(ctx, main, x + 11, y + 15, { color: lit ? '#263238' : '#90A4AE', fs: 10.6, weight: 800 })
  if (sub) txt(ctx, sub, x + 11, y + h - 10, { color: lit ? '#607D8B' : '#B0BEC5', fs: 8.8, weight: 700 })
}

function rowBig(ctx, x, y, w, h, lit, accent, main, sub, val) {
  box(ctx, x, y, w, h, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.6 : 1.1, r: 9 })
  if (lit) { rr(ctx, x, y + 6, 4, h - 12, 2); ctx.fillStyle = accent; ctx.fill() }
  txt(ctx, main, x + 12, y + 16, { color: lit ? '#263238' : '#90A4AE', fs: 11.2, weight: 900, font: MONO })
  txt(ctx, sub, x + 12, y + 34, { color: lit ? '#546E7A' : '#B0BEC5', fs: 8.8, weight: 700, font: MONO })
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
/* ① 器材与操作                                                        */
/* ================================================================== */
function step0View(t) {
  return seqState(t, S0_MARKS)
}

function drawStep0(ctx, t) {
  const v = step0View(t)
  drawStageRig(ctx, { n: v.n, pointerCm: v.pointerCm, showGuide: true, guideTag: null })
  readCard(ctx, v.pointerCm, v.pointerCm - L0_CM)

  if (v.n === 0 && !v.animating && t < 1.5) leftBadge(ctx, '🤔 为什么要先测“竖直悬挂、不挂钩码”的原长？', 'info')
  else if (v.animating) leftBadge(ctx, `＋挂第 ${v.n} 只钩码：F = ${fmtF(forceN(v.n))}，弹簧伸长中…`, 'calc')
  else leftBadge(ctx, `✓ ${v.n} 只钩码：l = ${fmtL(v.pointerCm)} → x = l − l₀ = ${fmtX(v.pointerCm - L0_CM)}`, 'good')

  const { x, w, y0 } = panelHead(ctx, '① 器材与操作', '先测原长 l₀ → 挂钩码看伸长（等稳定、平视读数）')
  const rows = [
    [true, COL.blue, '竖直悬挂、不挂钩码', '指针的读数就是原长 l₀ = 7.00 cm'],
    [t >= 1.5, COL.orange, '每挂 1 只钩码（0.5 N）：下移 2.00 cm', 'x = l − l₀：伸长量 = 指针读数 − 原长'],
    [t >= 2.4, COL.teal, '刻度尺竖直贴近弹簧', '不接触、不歪斜；0 刻度在上，毫米分度'],
    [t >= 1.5 && !v.animating, COL.purple, '等弹簧稳定，视线平视指针', '毫米下再估读一位 → 估读到 0.01 cm'],
  ]
  const rh = 42
  const gap = 7
  rows.forEach(([lit, accent, main, sub], i) => rowBox(ctx, x, y0 + i * (rh + gap), w, rh, lit, accent, main, sub))
  const ny = y0 + 4 * (rh + gap) + 1
  noteBox(ctx, x, ny, w, 188 - ny, '📏 刻度尺怎么读？', [
    '1 cm 大格 = 10 mm，最小分度 1 mm（毫米刻度）',
    '毫米下再估读一位 → 读数写到 0.01 cm（如 9.00 cm）',
    '刻度尺 0 在上、20 在下；指针水平对齐哪条刻度就读哪',
  ], { fill: '#FFFDE7', stroke: '#FFE082', color: '#6A4A12', titleColor: '#8A5A00' })

  let pl
  let tone
  if (v.n === 0 && !v.animating) { pl = ['不挂钩码、竖直悬挂：指针指在 7.00 cm', '原长 l₀ = 7.00 cm（不是水平测的原长）']; tone = 'info' }
  else if (v.animating) { pl = [`＋挂第 ${v.n} 只钩码：F = ${fmtF(forceN(v.n))}`, '等弹簧稳定、不振动后再读数']; tone = 'info' }
  else { pl = [`${v.n} 只钩码：F = ${fmtF(forceN(v.n))}，l = ${fmtL(v.pointerCm)}`, `x = l − l₀ = ${fmtL(v.pointerCm)} − 7.00 cm = ${fmtX(v.pointerCm - L0_CM)}`]; tone = 'calc' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ② 挂钩码、读数                                                      */
/* ================================================================== */
function step1View(t) {
  return seqState(t, S1_MARKS)
}

function drawStep1(ctx, t) {
  const v = step1View(t)
  drawStageRig(ctx, { n: v.n, pointerCm: v.pointerCm, showGuide: true, guideTag: null })
  readCard(ctx, v.pointerCm, v.pointerCm - L0_CM)

  const xNow = v.pointerCm - L0_CM
  if (t < S1_MARKS[0]) leftBadge(ctx, '🤔 挂上钩码，指针会下移到哪里？', 'info')
  else if (v.animating) leftBadge(ctx, `＋挂第 ${v.n} 只钩码：F = ${fmtF(forceN(v.n))}，弹簧伸长中…`, 'calc')
  else leftBadge(ctx, `✓ ${v.n} 只钩码：l = ${fmtL(v.pointerCm)} → x = l − l₀ = ${fmtX(xNow)}`, 'good')

  const { x, w, y0 } = panelHead(ctx, '② 挂钩码、读数记录', 'F = 0.5n N · l = 7.00 + 2.00n cm · x = l − l₀')
  const rh = 44
  const gap = 6
  ALL_ROWS.forEach((r, i) => {
    const lit = t >= S1_MARKS[i]
    rowBig(ctx, x, y0 + i * (rh + gap), w, rh, lit, S1_ACCENT[i], `${r.n} 只 · F = ${fmtF(r.F)}`, `l = ${fmtL(r.l)}`, `x = ${fmtX(r.x)}`)
  })
  const ny = y0 + 5 * (rh + gap) + 1
  noteBox(ctx, x, ny, w, 188 - ny, '', [
    '规律：每多挂 1 只（+0.5 N），伸长量多 2.00 cm',
    'x = l − l₀（伸长量），不是弹簧长度 l；估读到 0.01 cm',
  ], { fill: '#E8F5E9', stroke: '#A5D7A7', color: '#1B5E20' })

  let pl
  let tone
  if (t < S1_MARKS[0]) { pl = ['挂 1 只钩码：F = 0.5 N', '等弹簧稳定后再读指针示数']; tone = 'info' }
  else if (v.animating) { pl = [`＋挂第 ${v.n} 只钩码：F = ${fmtF(forceN(v.n))}`, '等弹簧稳定、不振动后再读数']; tone = 'info' }
  else { pl = [`${v.n} 只钩码：F = ${fmtF(forceN(v.n))} · l = ${fmtL(v.pointerCm)}`, `x = l − l₀ = ${fmtL(v.pointerCm)} − 7.00 cm = ${fmtX(xNow)}`]; tone = 'calc' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ③ 作 F-x 图像                                                       */
/* ================================================================== */
function step2View(t) {
  const raw = (t - S2_P0) / S2_SPAN
  const p = Math.max(0, Math.min(1, raw))
  return {
    p,
    plotting: t >= S2_P0 && p < 0.55,
    line: p >= 0.55 && p < 0.8,
    tri: p >= 0.8 && p < 1,
    done: p >= 1,
  }
}

function drawStep2(ctx, t) {
  const v = step2View(t)
  drawSfGraph(ctx, { rows: ALL_ROWS, p: v.p, k: SPRING_K, frame: GRAPH_FRAME, showCards: false })

  if (t < S2_P0) leftBadge(ctx, '🤔 怎样直观看出 F 与伸长量 x 的关系？→ 作 F-x 图像', 'info')
  else if (v.plotting) leftBadge(ctx, '描点：横轴伸长量 x / cm、纵轴弹力 F / N，逐点描出 5 组数据', 'calc')
  else if (v.line) leftBadge(ctx, '连线：各点在一条过原点的直线上 → F 与 x 成正比', 'calc')
  else if (v.tri) leftBadge(ctx, '取三角形：Δx = 4.00 cm、ΔF = 1.0 N → k = ΔF/Δx', 'calc')
  else leftBadge(ctx, '✓ k = ΔF/Δx = 25.0 N/m = 0.25 N/cm → F = kx', 'good')

  const { x, w, y0 } = panelHead(ctx, '③ 作 F-x 图像求 k', '描点 → 过原点连线 → 斜率三角形 → k = ΔF/Δx')
  const th = 108
  box(ctx, x, y0, w, th, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.2, r: 9 })
  txt(ctx, '📋 数据表（l₀ = 7.00 cm）', x + 10, y0 + 12, { color: '#37474F', fs: 9.2, weight: 900 })
  txt(ctx, ' n    F/N     l/cm    x/cm', x + 12, y0 + 29, { color: '#90A4AE', fs: 9, weight: 700, font: MONO })
  ALL_ROWS.forEach((r, i) => {
    const lit = v.p >= i * 0.11
    txt(ctx, `${r.n}    ${r.F.toFixed(1)}    ${r.l.toFixed(2)}   ${r.x.toFixed(2)}`, x + 12, y0 + 45 + i * 15, {
      color: lit ? '#1565C0' : '#B0BEC5', fs: 9.6, weight: lit ? 800 : 600, font: MONO,
    })
  })
  const ry = y0 + th + 6
  rowBox(ctx, x, ry, w, 38, v.p >= 0.8, COL.orange, '5 个点在一条直线上，且过原点', 'F 与 x 成正比（F ∝ x）；图线过原点')
  rowBig(ctx, x, ry + 44, w, 46, v.p >= 0.8, COL.green, 'k = ΔF / Δx', '= 1.0 N ÷ 0.04 m', '25.0 N/m')
  const ny = ry + 44 + 46 + 6
  noteBox(ctx, x, ny, w, 188 - ny, '', [
    'k = 0.25 N/cm × 100 = 25.0 N/m（cm 化成 m）',
    '每挂 1 只（0.5 N）伸长 2.00 cm：x = F / k',
    'F-x 图线：过原点的倾斜直线，斜率 = k',
  ], { fill: '#FFF3E0', stroke: '#FFB74D', color: '#8A5A00' })

  let pl
  let tone
  if (t < S2_P0) { pl = ['建立坐标系：横轴 x / cm，纵轴 F / N', 'x = 0 时 F = 0 → 图线过原点']; tone = 'info' }
  else if (v.plotting) { pl = ['描点：5 组 (x, F) = (2.0,0.5) … (10.0,2.5)', '点用“×”或“·”标出，旁边可标数值']; tone = 'info' }
  else if (v.line) { pl = ['连线：五个点在一条过原点的直线上', '→ F 与伸长量 x 成正比（F ∝ x）']; tone = 'calc' }
  else if (v.tri) { pl = ['斜率三角形：Δx = 4.00 cm，ΔF = 1.0 N', 'k = ΔF/Δx = 1.0 N ÷ 0.04 m']; tone = 'calc' }
  else { pl = ['k = ΔF/Δx = 1.0 N ÷ 0.04 m = 25.0 N/m', '= 0.25 N/cm → F = kx（胡克定律）']; tone = 'good' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ④ 易错辨析                                                          */
/* ================================================================== */
function step3View(t) {
  const idx = Math.min(S3.length - 1, Math.floor(t / S3_SD))
  const lt = t - idx * S3_SD
  return { idx, lt, card: S3[idx], reveal: lt >= 0.9 }
}

function drawStep3(ctx, t, clock) {
  const v = step3View(t)
  const c3 = v.card
  if (v.idx === 0) {
    drawStageRig(ctx, { n: 0, pointerCm: L0_CM, showGuide: true, guideTag: null })
    readCard(ctx, L0_CM, 0)
  } else if (v.idx === 1) {
    drawStageRig(ctx, { n: MAX_HOOKS, pointerCm: readingCm(MAX_HOOKS), showGuide: true, guideTag: null })
    readCard(ctx, readingCm(MAX_HOOKS), readingCm(MAX_HOOKS) - L0_CM)
  } else {
    drawSfGraph(ctx, { rows: ALL_ROWS, p: 1, k: SPRING_K, frame: GRAPH_FRAME, showCards: false })
  }
  void clock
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
    txt(ctx, c3.ans, x + 10, ay + 18, { color: '#C62828', fs: fitTxt(ctx, c3.ans, w - 20, 11.2, 900), weight: 900 })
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
  else plate(ctx, ['🤔 先自己判断：这个说法对吗？', '提示：原长怎么测、钩码挂多少、单位换算'], 'info')
}

/* ---------------- 底栏一句话（跟随演示节拍，不提前剧透） ---------------- */
function footText(step, t) {
  if (step === 0) {
    if (t < S0_MARKS[0]) return '🤔 为什么要先测原长？——原长 l₀ 必须取“竖直悬挂、不挂钩码”时指针的读数：本台 l₀ = 7.00 cm'
    const v = step0View(t)
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceN(v.n))}）：弹簧被拉长、指针下移，等它稳定、不振动后再读数`
    return `${v.n} 只钩码：指针读数 l = ${fmtL(v.pointerCm)}，伸长量 x = l − l₀ = ${fmtL(v.pointerCm)} − 7.00 cm = ${fmtX(v.pointerCm - L0_CM)}（每一只让弹簧伸长 2.00 cm）`
  }
  if (step === 1) {
    if (t < S1_MARKS[0]) return '🤔 挂上钩码，指针会下移到哪里？——每只钩码 50 g ≈ 0.5 N，先看挂 1 只时指针的读数'
    const v = step1View(t)
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceN(v.n))}）：弹簧正在伸长——等稳定后再读数，读数估读到 0.01 cm`
    const r = rowFor(v.n)
    return `${r.n} 只钩码：F = ${fmtF(r.F)}，指针读数 l = ${fmtL(r.l)}，伸长量 x = l − l₀ = ${fmtX(r.x)}——记录这一组`
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return '🤔 5 组数据摆在眼前：怎样一眼看出 F 与 x 的关系？——建立 F-x 坐标系，用图像处理数据'
    if (v.plotting) return '描点：横轴是伸长量 x（cm）、纵轴是弹力 F（N），把 (2.00, 0.5)、(4.00, 1.0)… 逐点描出'
    if (v.line) return '连线：五个点都在一条过原点的直线上——说明弹力 F 与伸长量 x 成正比'
    if (v.tri) return '求斜率：取三角形 Δx = 8.00 − 4.00 = 4.00 cm，ΔF = 2.0 − 1.0 = 1.0 N → k = ΔF/Δx'
    return 'k = ΔF/Δx = 1.0 N ÷ 0.04 m = 25.0 N/m = 0.25 N/cm：F-x 图线过原点、斜率 = k，即 F = kx（胡克定律）'
  }
  const v3 = step3View(t)
  if (v3.reveal) {
    return [
      '易错 A：l₀ 必须取竖直悬挂、不挂钩码时的读数 7.00 cm——水平放置测的原长偏短，用它会图线不过原点',
      '易错 B：必须在弹性限度内挂钩码（本台最多 5 只、x ≤ 10.00 cm）——超过后弹簧不能恢复原长、图线弯曲',
      '易错 C：0.25 N/cm = 25.0 N/m——cm 化成 m 要 ÷100，代入 k = ΔF/Δx 前先统一单位',
    ][v3.idx]
  }
  return '🤔 想一想：这个说法对吗？结合左侧演示的读数来判断，稍后揭晓正确说法'
}

function drawStage(ctx, step, t, clock) {
  if (step === 0) drawStep0(ctx, t)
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
}
const CLEAN_CONDS = [
  '不挂钩码、竖直悬挂：l₀ = 7.00 cm · 刻度尺竖直贴近 · 估读到 0.01 cm',
  '每只钩码 50 g ≈ 0.5 N · 每挂 1 只伸长 2.00 cm · x = l − l₀',
  'F-x 图线过原点、倾斜直线 · 斜率 = k = ΔF/Δx',
  '3 个常见错误说法 · 先想一想再看解析',
]
const CLEAN_S3 = [
  {
    tag: '误区 A · 原长取法', accent: '#C62828',
    q: '把弹簧水平放在桌面上测的原长当作 l₀？',
    ans: '✗ 必须测竖直悬挂、不挂钩码时的原长',
    body: '水平放置不受自身重力，测得原长偏短；本实验要测竖直悬挂、不挂钩码稳定时的读数 l₀ = 7.00 cm。',
    calc: ['l₀ = 7.00 cm（竖直悬挂）', 'x = l − l₀（不是弹簧长度 l）'],
    tip: '记住：l₀ 取竖直悬挂、不挂钩码时的读数',
  },
  {
    tag: '误区 B · 弹性限度', accent: '#E65100',
    q: '钩码挂得越多越好，超过弹性限度也没关系？',
    ans: '✗ 必须在弹性限度内：本台最多 5 只',
    body: '超过弹性限度弹簧发生塑性形变、不能恢复原长，F 与 x 不再成正比，F-x 图线会弯曲。',
    calc: ['x_max = 12.00 cm', '5 只：x = 10.00 cm < 12 cm ✓'],
    tip: '记住：在弹性限度内挂钩码，最多 5 只',
  },
  {
    tag: '误区 C · 单位换算', accent: '#6A1B9A',
    q: '算出 k = 0.25 N/cm，就说 k = 0.25 N/m？',
    ans: '✗ cm 要化成 m：0.25 N/cm = 25.0 N/m',
    body: '1 m = 100 cm，0.25 N/cm × 100 = 25.0 N/m；代入 k = ΔF/Δx 前先统一单位。',
    calc: ['Δx = 4.00 cm = 0.04 m，ΔF = 1.0 N', 'k = 1.0 N ÷ 0.04 m = 25.0 N/m'],
    tip: '记住：cm 化成 m 要 ÷100',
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
  cFit(ctx, TOP_TITLE[step], -302, -109, 330, { fs: 11.5, weight: 900, color: '#ECEFF1', minFs: 10.2 })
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
    const v = step0View(t)
    if (t < S0_MARKS[0]) return ['待演示：为什么要先测原长？', 'info']
    if (v.animating) return [`＋挂第 ${v.n} 只：F = ${fmtF(forceN(v.n))}，伸长中…`, 'calc']
    return [`✓ ${v.n} 只钩码：l = ${fmtL(v.pointerCm)} → x = ${fmtX(v.pointerCm - L0_CM)}`, 'ok']
  }
  if (step === 1) {
    const v = step1View(t)
    if (t < S1_MARKS[0]) return ['待演示：挂上钩码，指针下移到哪？', 'info']
    if (v.animating) return [`＋挂第 ${v.n} 只：F = ${fmtF(forceN(v.n))}，伸长中…`, 'calc']
    return [`✓ ${v.n} 只：F = ${fmtF(forceN(v.n))} · l = ${fmtL(v.pointerCm)}`, 'ok']
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return ['待演示：怎样看出 F 与 x 的关系？', 'info']
    if (v.plotting) return ['描点：横轴 x / cm，纵轴 F / N', 'info']
    if (v.line) return ['连线：过原点的直线 → F ∝ x', 'ok']
    if (v.tri) return ['取三角形：Δx = 4.00 cm，ΔF = 1.0 N', 'info']
    return ['✓ k = ΔF/Δx = 25.0 N/m = 0.25 N/cm', 'ok']
  }
  const v3 = step3View(t)
  const letter = ['A', 'B', 'C'][v3.idx]
  const short = ['原长取法', '弹性限度', '单位换算'][v3.idx]
  if (!v3.reveal) return [`易错 ${letter} · ${short}：先想一想对吗？`, 'warn']
  return [
    ['✓ 误区 A：l₀ 取竖直悬挂、不挂钩码', 'ok'],
    ['✓ 误区 B：最多 5 只，弹性限度内', 'ok'],
    ['✓ 误区 C：0.25 N/cm = 25.0 N/m', 'ok'],
  ][v3.idx]
}
function cleanFoot(step, t) {
  if (step === 0) {
    const v = step0View(t)
    if (t < S0_MARKS[0]) return '🤔 为什么先测原长？不挂钩码、竖直悬挂稳定时指针读数 l₀ = 7.00 cm'
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceN(v.n))}）：等弹簧稳定、不振动后再读数`
    return `${v.n} 只钩码：l = ${fmtL(v.pointerCm)}，x = l − l₀ = ${fmtX(v.pointerCm - L0_CM)}（每只伸长 2.00 cm）`
  }
  if (step === 1) {
    const v = step1View(t)
    if (t < S1_MARKS[0]) return '🤔 挂上钩码，指针会下移到哪里？每只钩码 50 g ≈ 0.5 N'
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceN(v.n))}）：等稳定后再读数，估读到 0.01 cm`
    const r = rowFor(v.n)
    return `${r.n} 只钩码：F = ${fmtF(r.F)}，l = ${fmtL(r.l)}，x = l − l₀ = ${fmtX(r.x)}`
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return '🤔 5 组数据：建立 F-x 坐标系，用图像处理数据看 F 与 x 的关系'
    if (v.plotting) return '描点：横轴伸长量 x（cm），纵轴弹力 F（N），逐点描出 5 组数据'
    if (v.line) return '连线：5 个点在一条过原点的直线上 → 弹力 F 与伸长量 x 成正比'
    if (v.tri) return '求斜率：取 Δx = 8.00−4.00 = 4.00 cm，ΔF = 2.0−1.0 = 1.0 N'
    return 'k = ΔF/Δx = 1.0 N ÷ 0.04 m = 25.0 N/m = 0.25 N/cm，即 F = kx（胡克定律）'
  }
  const v3 = step3View(t)
  if (!v3.reveal) return '🤔 想一想：这个说法对吗？结合左侧演示的读数判断，稍后揭晓正确说法'
  return [
    '易错 A：l₀ 必须取竖直悬挂、不挂钩码时的读数 7.00 cm，水平测的原长偏短',
    '易错 B：必须在弹性限度内挂钩码（最多 5 只、x ≤ 10.00 cm），超过后图线弯曲',
    '易错 C：0.25 N/cm = 25.0 N/m（cm 化成 m 要 ÷100），代入前先统一单位',
  ][v3.idx]
}

/* ---------- 暗场器材块 ---------- */
function drawCleanApparatusBlock(ctx, o) {
  const x = -314; const y = -60; const w = 322; const h = 242
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.clip()
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, '#3E444B'); g.addColorStop(0.55, '#31373D'); g.addColorStop(1, '#252A2F')
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
  const rg = ctx.createRadialGradient(-120, -20, 20, -120, -20, 250)
  rg.addColorStop(0, 'rgba(255,214,150,0.10)'); rg.addColorStop(1, 'rgba(255,214,150,0)')
  ctx.fillStyle = rg
  ctx.fillRect(x, y, w, h)
  ctx.translate(-173, -40)
  ctx.scale(0.55, 0.55)
  drawSfApparatus(ctx, { parts: SF_ALL_ON, showGuide: true, guideTag: null, ...o })
  ctx.restore()
  ctx.save()
  rr(ctx, x, y, w, h, 10)
  ctx.strokeStyle = '#263238'; ctx.lineWidth = 1.4; ctx.stroke()
  ctx.restore()
}

/* ---------- ① 器材与操作 ---------- */
function drawCleanStep0(ctx, t) {
  const v = step0View(t)
  drawCleanApparatusBlock(ctx, { n: v.n, pointerCm: v.pointerCm })
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  txt(ctx, '① 器材与操作', x + 12, y + 16, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, '先测竖直悬挂的原长 l₀ → 挂钩码看伸长', x + 12, y + 31, { color: '#78909C', fs: 10.0, weight: 700 })
  const rows = [
    [true, COL.blue, '不挂钩码：指针读数就是原长', 'l₀ = 7.00 cm（不是水平测的原长）'],
    [t >= S0_MARKS[0], COL.orange, '每挂 1 只钩码（0.5 N）→ 伸长 2.00 cm', 'n 只：F = 0.5n N，x = 2.00n cm'],
    [true, COL.teal, '刻度尺竖直贴近弹簧（不接触）', '0 在上、20 在下；毫米分度'],
    [t >= S0_MARKS[0] && !v.animating, COL.purple, '等稳定、视线平视：估读到 0.01 cm', '毫米下再估读一位（7.00、9.00 cm）'],
  ]
  rows.forEach(([lit, accent, main, sub], i) => {
    const ry = y + 40 + i * 31
    cPanel(ctx, x + 10, ry, w - 20, 27, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 7 })
    if (lit) { rr(ctx, x + 10, ry + 4, 3.4, 19, 1.7); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, main, x + 18, ry + 10, w - 40, { color: lit ? '#263238' : '#90A4AE', fs: 10.8, weight: 800, minFs: 10.0 })
    cFit(ctx, sub, x + 18, ry + 21.5, w - 40, { color: lit ? '#607D8B' : '#B0BEC5', fs: 10.0, weight: 700, minFs: 9.8 })
  })
  const top = y + 170
  cPanel(ctx, x + 10, top, w - 20, 62, { fill: '#FFF8E1', stroke: '#FFD54F', lw: 1.2, r: 8 })
  cFit(ctx, `当前读数 · n = ${v.n} 只 · F = ${fmtF(forceN(v.n))}`, x + 19, top + 14, w - 38, { color: '#8A5A00', fs: 10.0, weight: 800, minFs: 9.8 })
  txt(ctx, `l = ${fmtL(v.pointerCm)}`, x + 18, top + 38, { color: COL.orange, fs: 12.4, weight: 900, font: MONO })
  txt(ctx, `x = ${fmtX(Math.max(0, v.pointerCm - L0_CM))}`, x + w - 18, top + 38, { color: COL.green, fs: 12.4, weight: 900, align: 'right', font: MONO })
  txt(ctx, 'x = l − l₀（伸长量，不是弹簧长度 l）', x + 18, top + 53, { color: '#8A5A00', fs: 10.0, weight: 700 })
}

/* ---------- ② 挂钩码、读数 ---------- */
function drawCleanStep1(ctx, t) {
  const v = step1View(t)
  drawCleanApparatusBlock(ctx, { n: v.n, pointerCm: v.pointerCm })
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  txt(ctx, '② 挂钩码、读数记录', x + 12, y + 16, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, 'F = 0.5n N · l = 7.00 + 2.00n cm · x = l − l₀', x + 12, y + 31, { color: '#78909C', fs: 10.0, weight: 700 })
  ALL_ROWS.forEach((r, i) => {
    const lit = t >= S1_MARKS[i]
    const accent = S1_ACCENT[i]
    const ry = y + 40 + i * 35
    cPanel(ctx, x + 10, ry, w - 20, 31, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 7 })
    if (lit) { rr(ctx, x + 10, ry + 4, 3.4, 23, 1.7); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, `${r.n} 只 · F=${fmtF(r.F)}`, x + 18, ry + 16, 86, { color: lit ? '#263238' : '#90A4AE', fs: 10.4, weight: 800, font: MONO, minFs: 9.8 })
    cFit(ctx, `l=${fmtL(r.l)} → x=${fmtX(r.x)}`, x + w - 18, ry + 16, 168, { color: lit ? accent : '#B0BEC5', fs: 10.4, weight: 800, align: 'right', font: MONO, minFs: 9.6 })
  })
  cPanel(ctx, x + 10, y + 214, w - 20, 22, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.0, r: 7 })
  cFit(ctx, '规律：每多挂 1 只（+0.5 N），伸长 +2.00 cm', x + w / 2, y + 225, w - 36, { color: '#1B5E20', fs: 10.2, weight: 900, align: 'center', minFs: 10.0 })
}

/* ---------- ③ F-x 图像（clean 自绘，坐标放大、字清晰） ---------- */
function drawCleanGraph(ctx, frame, p, opts = {}) {
  const { active = true, panelW = 0, title = '③ F-x 图像', tag = '' } = opts
  const { x, y, w, h } = frame
  cPanel(ctx, x, y, w, h, { fill: '#FFFFFF', stroke: '#CFD8DC', lw: 1.2 })
  txt(ctx, title, x + 14, y + 17, { color: '#263238', fs: 11.4, weight: 900 })
  if (tag) txt(ctx, tag, x + w - 12, y + 17, { color: '#E65100', fs: 10.6, weight: 900, align: 'right', font: MONO })
  const panelX = panelW ? x + w - panelW - 12 : null
  const rightBound = panelW ? panelX - 14 : x + w - 14
  const ox = x + 52
  const oy = y + h - 30
  const XU = Math.min(34, (rightBound - ox) / 12)
  const FU = 54
  const px = (cm) => ox + cm * XU
  const py = (F) => oy - F * FU
  const XMAX = 12
  const YMAX = 3.0
  ctx.save()
  ctx.strokeStyle = '#E3EBF2'
  ctx.lineWidth = 1
  for (let c = 1; c <= XMAX; c += 1) {
    ctx.beginPath(); ctx.moveTo(px(c), py(0)); ctx.lineTo(px(c), py(YMAX)); ctx.stroke()
  }
  for (let f = 0; f <= YMAX + 1e-9; f += 0.5) {
    ctx.beginPath(); ctx.moveTo(px(0), py(f)); ctx.lineTo(px(XMAX), py(f)); ctx.stroke()
  }
  ctx.restore()
  // 坐标轴 + 箭头
  ctx.save()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(px(0), oy); ctx.lineTo(px(XMAX) + 8, oy)
  ctx.moveTo(px(0), oy); ctx.lineTo(px(0), py(YMAX) - 10)
  ctx.stroke()
  ctx.fillStyle = '#37474F'
  ctx.beginPath()
  ctx.moveTo(px(XMAX) + 11, oy); ctx.lineTo(px(XMAX) + 4, oy - 3.6); ctx.lineTo(px(XMAX) + 4, oy + 3.6); ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(px(0), py(YMAX) - 13); ctx.lineTo(px(0) - 3.6, py(YMAX) - 6); ctx.lineTo(px(0) + 3.6, py(YMAX) - 6); ctx.closePath(); ctx.fill()
  ctx.restore()
  // 刻度
  for (let c = 2; c <= XMAX; c += 2) {
    txt(ctx, String(c), px(c), oy + 12, { color: '#455A64', fs: 10.2, weight: 700, align: 'center', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(c), oy); ctx.lineTo(px(c), oy + 4); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  for (let f = 0.5; f <= YMAX + 1e-9; f += 0.5) {
    txt(ctx, f.toFixed(1), px(0) - 7, py(f), { color: '#455A64', fs: 10.2, weight: 700, align: 'right', font: MONO })
    ctx.beginPath(); ctx.moveTo(px(0) - 4, py(f)); ctx.lineTo(px(0), py(f)); ctx.strokeStyle = '#37474F'; ctx.lineWidth = 1.2; ctx.stroke()
  }
  txt(ctx, '0', px(0) - 7, oy + 12, { color: '#455A64', fs: 10.2, weight: 700, align: 'right', font: MONO })
  txt(ctx, 'x / cm', px(XMAX), oy + 25, { color: '#1565C0', fs: 10.6, weight: 800, align: 'right' })
  txt(ctx, 'F / N', px(0) - 32, py(YMAX) - 9, { color: '#1565C0', fs: 10.6, weight: 800 })

  if (active) {
    if (p > 0.55) {
      const frac = Math.min(1, (p - 0.55) / 0.25)
      const k = SPRING_K
      const xEnd = Math.min(XMAX, (YMAX / k) * 100) * frac
      ctx.save()
      ctx.strokeStyle = '#E65100'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(px(0), py(0))
      ctx.lineTo(px(xEnd), py((k * xEnd) / 100))
      ctx.stroke()
      ctx.restore()
    }
    const n = ALL_ROWS.length
    ALL_ROWS.forEach((r, i) => {
      const th = ((i + 1) / n) * 0.55
      if (p < th) return
      const cx = px(r.x); const cy = py(r.F)
      ctx.beginPath()
      ctx.arc(cx, cy, 4.2, 0, Math.PI * 2)
      ctx.fillStyle = '#1565C0'
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.2
      ctx.stroke()
      const lab = `${r.x.toFixed(1)}, ${r.F.toFixed(1)}`
      ctx.save()
      ctx.font = `800 10px ${MONO}`
      const lw = ctx.measureText(lab).width
      ctx.restore()
      const flip = cx + 6 + lw > frame.x + frame.w - 6 && panelW === 0
      txt(ctx, lab, flip ? cx - 6 : cx + 6, flip ? cy - 11 : cy + 13, { color: '#1565C0', fs: 10.0, weight: 800, align: flip ? 'right' : 'left', font: MONO })
    })
    if (p > 0.8) {
      const x1 = 4; const x2 = 8
      const F1 = (SPRING_K * x1) / 100; const F2 = (SPRING_K * x2) / 100
      ctx.save()
      ctx.setLineDash([5, 3])
      ctx.strokeStyle = '#E65100'
      ctx.lineWidth = 1.8
      ctx.beginPath()
      ctx.moveTo(px(x1), py(F1)); ctx.lineTo(px(x2), py(F1)); ctx.lineTo(px(x2), py(F2))
      ctx.stroke()
      ctx.setLineDash([])
      ctx.restore()
      txt(ctx, 'Δx = 4.00 cm', (px(x1) + px(x2)) / 2, py(F1) + 24, { color: '#E65100', fs: 10.0, weight: 800, align: 'center', font: MONO })
      txt(ctx, 'ΔF = 1.0 N', px(x2) + 9, (py(F1) + py(F2)) / 2, { color: '#E65100', fs: 10.0, weight: 800, font: MONO })
    }
  }

  // 右侧数据 + 斜率结果卡（仅全宽图）
  if (panelW) {
    const pw = panelW
    const py0 = y + 10
    cPanel(ctx, panelX, py0, pw, h - 20, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.0, r: 8 })
    txt(ctx, '📋 5 组数据', panelX + 10, py0 + 17, { color: '#263238', fs: 10.6, weight: 900 })
    const cols = [panelX + 18, panelX + 64, panelX + 114]
    ;['n', 'F/N', 'x/cm'].forEach((s, i) => txt(ctx, s, cols[i], py0 + 33, { color: '#90A4AE', fs: 10.0, weight: 800, align: 'center', font: MONO }))
    ALL_ROWS.forEach((r, i) => {
      const lit = active && p >= ((i + 1) / ALL_ROWS.length) * 0.55
      const ry = py0 + 49 + i * 18
      const c = lit ? '#1565C0' : (active ? '#B0BEC5' : '#B0BEC5')
      txt(ctx, String(r.n), cols[0], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
      txt(ctx, r.F.toFixed(1), cols[1], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
      txt(ctx, r.x.toFixed(2), cols[2], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
    })
    const ry0 = py0 + 144
    const ready = active && p >= 0.8
    cPanel(ctx, panelX + 8, ry0, pw - 16, 72, { fill: ready ? '#E8F5E9' : '#FFFFFF', stroke: ready ? '#66BB6A' : '#E3EAF2', lw: 1.2, r: 8 })
    const cx = panelX + pw / 2
    txt(ctx, '斜率 = k = ΔF/Δx', cx, ry0 + 15, { color: ready ? '#1B5E20' : '#90A4AE', fs: 10.0, weight: 800, align: 'center' })
    txt(ctx, ready ? '25.0 N/m' : 'k = —', cx, ry0 + 36, { color: ready ? '#2E7D32' : '#B0BEC5', fs: ready ? 14.2 : 12, weight: 900, align: 'center', font: MONO })
    txt(ctx, ready ? '= 0.25 N/cm' : '过原点直线', cx, ry0 + 52, { color: ready ? '#1B5E20' : '#90A4AE', fs: 10.2, weight: 800, align: 'center', font: MONO })
    txt(ctx, ready ? 'k = 1.0 N ÷ 0.04 m' : '描点 → 连线 → 三角形', cx, ry0 + 65, { color: ready ? '#2E7D32' : '#90A4AE', fs: 9.8, weight: 700, align: 'center', font: MONO })
  }
}

function drawCleanStep2(ctx, t) {
  const v = step2View(t)
  drawCleanGraph(ctx, { x: -314, y: -60, w: 628, h: 242 }, v.p, { active: t >= S2_P0, panelW: 158 })
}

/* ---------- ④ 易错辨析 ---------- */
function drawCleanInfoCard(ctx, s3, idx, reveal) {
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  ctx.save()
  ctx.font = `900 10.2px ${FONT}`
  const tw = Math.min(180, ctx.measureText(s3.tag).width + 20)
  ctx.restore()
  cPanel(ctx, x + 12, y + 10, tw, 20, { fill: s3.accent, stroke: '', r: 10 })
  txt(ctx, s3.tag, x + 12 + tw / 2, y + 20.5, { color: '#FFFFFF', fs: 10.2, weight: 900, align: 'center' })
  txt(ctx, `${idx + 1}/3`, x + w - 12, y + 20, { color: '#90A4AE', fs: 10.4, weight: 800, align: 'right', font: MONO })
  const qLines = wrapLines(ctx, s3.q, w - 24, 11.2, 800)
  qLines.slice(0, 2).forEach((ln, i) => txt(ctx, ln, x + 12, y + 44 + i * 15, { color: '#263238', fs: 11.2, weight: 900 }))
  const by = y + 66; const bh = 128
  cPanel(ctx, x + 12, by, w - 24, bh, { fill: reveal ? '#FAFDFB' : '#F8FAFC', stroke: reveal ? '#A5D6A7' : '#E3EAF2', lw: 1.2, r: 8 })
  if (!reveal) {
    txt(ctx, '🤔 想一想：这个说法对吗？', x + w / 2, by + 50, { color: '#90A4AE', fs: 11.2, weight: 800, align: 'center' })
    txt(ctx, '结合左侧演示的读数判断，稍后揭晓', x + w / 2, by + 74, { color: '#B0BEC5', fs: 10.2, weight: 700, align: 'center' })
  } else {
    const bw = w - 44
    let yy = by + 20
    const aLines = wrapLines(ctx, s3.ans, bw, 11.0, 900).slice(0, 2)
    aLines.forEach((ln, i) => txt(ctx, ln, x + 22, yy + i * 15, { color: '#C62828', fs: 11.0, weight: 900 }))
    yy += aLines.length * 15 + 7
    const bLines = wrapLines(ctx, s3.body, bw, 10.4, 700).slice(0, 3)
    bLines.forEach((ln, i) => txt(ctx, ln, x + 22, yy + i * 14.8, { color: '#455A64', fs: 10.4, weight: 700 }))
    yy += bLines.length * 14.8 + 8
    s3.calc.slice(0, 2).forEach((ln, i) => {
      if (yy + i * 14.2 <= by + bh - 9) {
        cFit(ctx, ln, x + 22, yy + i * 14.2, bw, { color: '#37474F', fs: 10.0, weight: 800, font: MONO, minFs: 9.2 })
      }
    })
  }
  cPanel(ctx, x + 12, y + 200, w - 24, 30, { fill: '#E8F5E9', stroke: '#A5D6A7', lw: 1.1, r: 7 })
  cFit(ctx, reveal ? s3.tip : '提示：原长怎么测 / 钩码挂多少 / 单位换算', x + w / 2, y + 215.5, w - 40, {
    color: reveal ? '#1B5E20' : '#90A4AE', fs: 10.6, weight: 900, align: 'center', minFs: 10.0,
  })
}
function drawCleanStep3(ctx, t) {
  const v = step3View(t)
  const s3 = CLEAN_S3[v.idx]
  if (v.idx === 0) {
    drawCleanApparatusBlock(ctx, { n: 0, pointerCm: L0_CM })
  } else if (v.idx === 1) {
    drawCleanApparatusBlock(ctx, { n: MAX_HOOKS, pointerCm: readingCm(MAX_HOOKS) })
  } else {
    drawCleanGraph(ctx, { x: -314, y: -60, w: 322, h: 242 }, 1, { active: true, panelW: 0, tag: 'k = 25.0 N/m' })
  }
  drawCleanInfoCard(ctx, s3, v.idx, v.reveal)
}

function drawCleanScene(ctx, step, t, clock) {
  drawCleanBg(ctx)
  if (step === 0) drawCleanStep0(ctx, t)
  else if (step === 1) drawCleanStep1(ctx, t)
  else if (step === 2) drawCleanStep2(ctx, t)
  else drawCleanStep3(ctx, t)
  void clock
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
export default function SpringForceScene() {
  const { compact, portrait } = useStageLayout()
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)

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
      ctx.translate(R.W / 2, R.H / 2)
      if (cleanRef.current) {
        const cw = canvas.width
        const k = canvas.clientWidth / CLEAN_VIEW_W
        const sc = k * Math.min(window.devicePixelRatio || 1, 2)
        ctx.setTransform(sc, 0, 0, sc, cw / 2, -CLEAN_TOP * sc)
        try {
          drawCleanScene(ctx, s.step, s.t, now / 1000)
        } catch (err) {
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -300, -100)
        }
      } else {
        drawScene(ctx, s.step, s.t, now / 1000)
      }
      ctx.restore()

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
    '▶ 演示：先测原长 l₀ → 挂钩码看伸长',
    '▶ 演示：挂 1→5 只钩码，逐组读数 x = l − l₀',
    '▶ 演示：描点 → 过原点连线 → 斜率求 k',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：不挂钩码读 l₀，再逐只挂钩码…',
    '正在演示：挂 1→5 只钩码，等稳定后读数…',
    '正在演示：描点、连线、作斜率三角形求 k…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：先测原长 l₀ → 挂钩码',
    '▶ 演示：挂 1→5 只，逐组读数',
    '▶ 演示：描点→连线→斜率求 k',
    '▶ 演示：三个易错说法辨析',
  ]
  const CLEAN_RUN = [
    '正在演示：测 l₀、挂钩码…',
    '正在演示：挂 1→5 只、读数…',
    '正在演示：描点、连线、求 k…',
    '正在演示：逐条辨析易错…',
  ]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : CLEAN_RUN[step]

  const v0 = step0View(s.t)
  const v1 = step1View(s.t)
  const v2 = step2View(s.t)
  const v3 = step3View(s.t)

  let liveItems
  if (step === 0) {
    const stateTxt = s.t < S0_MARKS[0] ? '不挂钩码 · 测 l₀' : v0.animating ? `挂第 ${v0.n} 只中…` : `${v0.n} 只钩码 · 已稳定`
    liveItems = [
      ['当前操作', stateTxt, s.t < S0_MARKS[0] ? COL.blue : COL.orange],
      ['原长 l₀', '7.00 cm', COL.blue],
      ['伸长量 x', s.t < S0_MARKS[0] ? 'x = l − l₀' : `x = ${fmtX(v0.pointerCm - L0_CM)}`, COL.green],
    ]
  } else if (step === 1) {
    liveItems = [
      ['钩码数 n', `${v1.n} 只${v1.animating ? ' · 伸长中' : ''}`, COL.orange],
      ['弹力 F', fmtF(forceN(v1.n)), COL.blue],
      ['伸长量 x', fmtX(v1.pointerCm - L0_CM), COL.green],
    ]
  } else if (step === 2) {
    liveItems = [
      ['描点进度', v2.done || v2.line || v2.tri ? '5/5 ✓' : `${Math.min(5, Math.floor(v2.p * 0.55 / 0.11) + (v2.p > 0 && v2.p < 0.55 ? 1 : 0)) || 0}/5`, COL.blue],
      ['图线特征', v2.p >= 0.8 ? '过原点直线 ✓' : '—', COL.orange],
      ['斜率 k', v2.p >= 0.8 ? '25.0 N/m' : '—', COL.green],
    ]
  } else {
    const keys = compact ? ['竖直悬挂不挂钩码', '弹性限度内', '0.25 N/cm=25 N/m'] : ['l₀ 竖直悬挂、不挂钩码', '弹性限度内（≤5 只）', '0.25 N/cm = 25.0 N/m']
    liveItems = [
      ['当前误区', ['A · 原长取法', 'B · 弹性限度', 'C · 单位换算'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? COL.red : COL.orangeLt],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
    ]
  }

  let liveItemsClean
  if (step === 0) {
    const stateTxt = s.t < S0_MARKS[0] ? '不挂钩码·测l₀' : v0.animating ? `挂第${v0.n}只中…` : `${v0.n}只·已稳定`
    liveItemsClean = [
      ['当前操作', stateTxt, s.t < S0_MARKS[0] ? COL.blue : COL.orange],
      ['原长 l₀', '7.00 cm', COL.blue],
      ['指针读数 l', fmtL(v0.pointerCm), COL.orange],
      ['伸长量 x', fmtX(Math.max(0, v0.pointerCm - L0_CM)), COL.green],
    ]
  } else if (step === 1) {
    liveItemsClean = [
      ['钩码数 n', `${v1.n} 只${v1.animating ? '·伸长中' : ''}`, COL.orange],
      ['弹力 F', fmtF(forceN(v1.n)), COL.blue],
      ['指针读数 l', fmtL(v1.pointerCm), COL.orange],
      ['伸长量 x', fmtX(v1.pointerCm - L0_CM), COL.green],
    ]
  } else if (step === 2) {
    const nPts = s.t >= S2_P0 ? Math.min(5, Math.floor(v2.p / 0.11)) : 0
    liveItemsClean = [
      ['描点进度', `${nPts}/5${nPts >= 5 ? ' ✓' : ''}`, COL.blue],
      ['图线特征', v2.p >= 0.8 ? '过原点直线 ✓' : '—', COL.orange],
      ['斜率 k', v2.p >= 0.8 ? '25.0 N/m' : '—', COL.green],
      ['斜率三角形', v2.p >= 0.8 ? 'Δx4cm·ΔF1N' : '—', COL.purple],
    ]
  } else {
    const keys = ['竖直悬挂不挂钩码', '最多5只·限度内', '1N/cm=100N/m']
    const remind = ['原长不能水平测', '否则不能恢复原长', 'cm化成m要÷100']
    liveItemsClean = [
      ['当前误区', ['① 原长取法', '② 弹性限度', '③ 单位换算'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '待揭晓', v3.reveal ? COL.red : '#90A4AE'],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
      ['提醒', v3.reveal ? remind[v3.idx] : '—', COL.purple],
    ]
  }

  const footNote = compact
    ? '口径：l₀ = 7.00 cm（竖直悬挂）· 钩码 0.5 N/只 · k = 25.0 N/m · 每只伸长 2.00 cm'
    : '口径：弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 l₀ = 7.00 cm；每只钩码 50 g，g = 10 N/kg → 0.5 N/只；劲度系数 k = 25 N/m = 0.25 N/cm，每只钩码使弹簧伸长 Δx = F/k = 2.00 cm；n 只钩码（1..5）：F = 0.5n N、l = 7.00 + 2.00n cm、x = l − l₀ = 2.00n cm；刻度尺 0 在上、毫米分度，读数估读到 0.01 cm；弹性限度 x ≤ 12 cm；≥ 4 组数据作 F-x 图像，过原点的直线斜率 = k。'
  const title = '探究弹力和弹簧伸长关系'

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
        <NbSpringForceLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '探究弹力和弹簧伸长关系' : '⚙️ 探究弹力和弹簧伸长关系'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '弹簧 · 刻度尺 · 钩码 · F-x 图像 · 易错' : '悬挂弹簧 + 刻度尺 + 钩码 + F-x 图像 + 易错辨析'}</div>}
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
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.8 : compact ? 9.2 : 11, whiteSpace: compact ? 'nowrap' : 'normal', overflow: 'hidden', textOverflow: 'ellipsis', lineHeight: cleanLandscape ? 1.3 : 1.35 }}>{v}</b>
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
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  demoPaneClean: { padding: 0 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#EEF3F8', touchAction: 'none' },
  canvasAbsClean: { borderRadius: 0, background: '#EEF3F8' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350, flex: '0 0 350px', minHeight: 0, background: '#fff', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 240, flex: '0 0 240px' },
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