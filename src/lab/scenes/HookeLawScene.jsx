/**
 * HookeLawScene.jsx — 探究胡克定律（力学第 15 项 · 高中力学 · 增强版）
 *
 * 【双 Tab 结构】SceneShell：
 *   Tab1「📊 实验演示」：四步演示（对标抖音同知识点优秀视频：钩子问题 → 演示 → 读数/作图 → 结论）
 *     ① 器材与平衡：先测竖直悬挂原长 l₀ = 7.00 cm → 挂 1 只 0.5 N 钩码静止：F弹（向上）= G（向下）= 0.5 N 二力平衡，伸长 x = 2.00 cm
 *     ② 挂钩码、读数：1→5 只钩码（F = 0.5…2.5 N），l = 9.00…17.00 cm，x = 2.00…10.00 cm，各组 F/x 恒为 25.0 N/m
 *     ③ F-x 图像与并联：单弹簧 k₁ = 25 N/m（橙线）vs 双弹簧并联 k_eff = k₁ + k₂ = 50 N/m（紫线，同一伸长下 F 加倍、图线更陡）
 *     ④ 易错辨析：A 把长度 l 当伸长量 x / B 并联后 k 变小 / C 超过弹性限度仍是直线
 *     · 右侧栏六栏 RichText（**加粗** 关键数字/结论）：实验目的 / 原理 / 器材 / 操作步骤 / 注意事项 / 实验结论
 *   Tab2「🔧 自己动手」：NbHookeLawLab（NB 同款写实实验台 + 增强：单/并联 × k 两档 + 最小二乘拟合 k̂/截距/R² + CSV 导出）
 * 口径全部来自 hookeLawModel.js；画法来自 springForceRig.js（NB 同款器材，并联追加第二根弹簧与连接横杆）+ hookeLawRig.js（双图线坐标纸）。
 */
import React, { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbHookeLawLab from './NbHookeLawLab'
import { rowFor, readingCmFor, forceFor } from './hookeLawModel'
import { HOOKS_LIST, L0_CM, SPRING_K, fmtL, fmtX, fmtF } from './springForceModel'
import { drawSfApparatus, SF_ALL_ON, SF_SPRING_X, SF_PPC } from './springForceRig'
import { drawHlGraph } from './hookeLawRig'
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

/* 单弹簧 k = 25 N/m 与 双弹簧并联（每根 25 N/m）两组数据（口径来自 hookeLawModel） */
const SINGLE_ROWS = HOOKS_LIST.map((n) => rowFor(SPRING_K, 'single', n))
const PAR_ROWS = HOOKS_LIST.map((n) => rowFor(SPRING_K, 'parallel', n))
const K_SINGLE = 25
const K_PAR = 50
const DUR = [7.0, 7.5, 9.0, 7.8]

/* ① 器材与平衡 */
const S0_MARKS = [2.0]
/* ② 挂钩码、读数 */
const S1_MARKS = [0.5, 1.9, 3.3, 4.7, 6.1]
const S1_ACCENT = [COL.blue, COL.teal, COL.orange, COL.purple, COL.green]
/* ③ F-x 图像与并联 */
const S2_P0 = 0.8
const S2_SPAN = 6.4
/* ④ 易错辨析 */
const S3_SD = 2.6
const S3 = [
  {
    tag: '误区 A', short: 'A', accent: '#C62828',
    q: '弹簧长 9.00 cm，伸长量就是 9.00 cm？',
    ans: '✗ 伸长量 x = l − l₀ = 9.00 − 7.00 = 2.00 cm。',
    body: 'l 是弹簧的总长度（刻度尺上指针的读数），x 是相对原长的变化量。若把 l 当 x 描点，图线不过原点、横轴截距就是 l₀ = 7.00 cm，写出的关系式也错了。',
    calc: 'l = 9.00 cm，l₀ = 7.00 cm\nx = l − l₀ = 2.00 cm ≠ 9.00 cm\n用 l 作横轴 → 图线不过原点',
    tip: '记住：x = l − l₀，伸长量不是弹簧长度',
    negBadge: '🤔 误区 A：弹簧长 9.00 cm，伸长量就是 9.00 cm 吗？',
    posBadge: '✗ 伸长量 x = l − l₀ = 9.00 − 7.00 = 2.00 cm',
    plate: ['x = l − l₀：伸长量是变化量，不是弹簧长度 l', 'l = 9.00 cm → x = 2.00 cm（l₀ = 7.00 cm）'],
  },
  {
    tag: '误区 B', short: 'B', accent: '#6A1B9A',
    q: '两根弹簧并起来更软，劲度系数会变小？',
    ans: '✗ 反了：并联更硬，k_eff = k₁ + k₂ 更大。',
    body: '并联的两根弹簧伸长量相同为 x，每根各出力 k₁x、k₂x，总弹力 F = k₁x + k₂x = (k₁ + k₂)x，所以 k_eff = k₁ + k₂。两根 25 N/m 并联后是 50 N/m，每挂 1 只 0.5 N 钩码只伸长 1.00 cm。',
    calc: 'k_eff = k₁ + k₂ = 25 + 25 = 50 N/m\n并·25：每只伸长 0.5 ÷ 50 = 0.01 m = 1.00 cm\n单·25：每只伸长 0.5 ÷ 25 = 0.02 m = 2.00 cm',
    tip: '记住：并联 k = k₁ + k₂（更硬）；串联才更软',
    negBadge: '🤔 误区 B：两根弹簧并联后更软、k 变小？',
    posBadge: '✗ 并联更硬：k_eff = k₁ + k₂ = 25 + 25 = 50 N/m',
    plate: ['并联：两簧伸长相同 x，F = k₁x + k₂x = (k₁ + k₂)x', 'k_eff = k₁ + k₂ = 50.0 N/m（单根 25 + 25）'],
  },
  {
    tag: '误区 C', short: 'C', accent: '#E65100',
    q: '钩码挂得越多越好，超过弹性限度也是直线？',
    ans: '✗ 弹性限度内才成正比：本台 x ≤ 10.00 cm < 12 cm。',
    body: '超过弹性限度后弹簧发生塑性形变，撤去钩码也不能恢复原长，弹力与伸长量不再成正比，F-x 图线末端会弯曲，胡克定律不再成立。k 越大越硬（同一伸长量需要更大的力），但同样不能超过弹性限度。',
    calc: '弹性限度：x_max = 12.00 cm\n单·25：5 只时 x = 10.00 cm < 12 cm ✓\n并·25：5 只时 x = 5.00 cm ✓（更硬）',
    tip: '记住：在弹性限度内挂钩码，形变才能完全恢复',
    negBadge: '🤔 误区 C：钩码挂得越多越好，超过弹性限度也是直线？',
    posBadge: '✗ 弹性限度内 F = kx 成立：本台 x ≤ 10.00 cm',
    plate: ['弹性限度内：F = kx 成立，F-x 图线是过原点的直线', '本台 4 种组合最大伸长 10.00 cm < 12.00 cm ✓'],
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

/* ---------------- 侧栏文案（RichText：**加粗**，简练、关键文字醒目） ---------------- */
const LESSON = {
  purpose: '在**弹性限度**内验证 **F = kx**：用 **F-x 图像**的**斜率**求劲度系数 k，再比较**两根弹簧并联**后的等效劲度系数。',
  principle: '**胡克定律**：弹性限度内 **F = kx**，其中 x = l − l₀ 是**伸长量**（不是弹簧长度）。\n**F-x 图像**：过原点的倾斜直线，**斜率 = k**（k = ΔF/Δx）。\n**并联**：两根弹簧伸长相同 Δx，F总 = k₁Δx + k₂Δx → **k_eff = k₁ + k₂**。\n口径：钩码 50 g ≈ **0.5 N/只**（g = 10 N/kg）；原长 l₀ = **7.00 cm**；每根弹簧 k = 25 / 50 N/m 两档。',
  apparatus: '**悬挂横条**（可并排挂两根弹簧）、**弹簧**、**刻度尺**（毫米分度，0 在上）、**钩码 5 只**（50 g/只）、**实验桌**。',
}

const STEPS = [
  { short: '① 器材平衡', name: '器材与平衡' },
  { short: '② 挂钩码读数', name: '挂钩码、读数' },
  { short: '③ F-x 与并联', name: 'F-x 图像与并联' },
  { short: '④ 易错辨析', name: '易错辨析' },
]

const TOP_TITLE = [
  '① 器材与平衡：为什么先测 l₀？挂 1 只钩码静止时受哪两个力？',
  '② 挂钩码、读数：伸长量 x 怎样随钩码数变化？F 与 x 成正比吗？',
  '③ F-x 图像与并联：斜率为什么是 k？两根弹簧并联后 k 怎么变？',
  '④ 易错辨析：长度与伸长量、并联的 k、弹性限度',
]
const RIGHT_TIP = ['高一 · 必修一 · 胡克定律', 'F = kx · x = l − l₀', '单 25 N/m · 并 50 N/m', '3 个常见错误说法']

const STEP_GUIDE = [
  [
    '器材：**悬挂横条**、**弹簧**、**刻度尺**（毫米分度，0 在上）、**钩码 5 只**（每只 50 g ≈ **0.5 N**）。',
    '**不挂钩码**、竖直悬挂稳定时，平视指针读刻度尺：**l₀ = 7.00 cm**（原长，不能用水平放置的读数）。',
    '挂 1 只钩码静止：向下的拉力 **F拉 = G = 0.5 N** 与向上的弹力 **F弹** 平衡，指针 l = **9.00 cm**，**x = l − l₀ = 2.00 cm**。',
  ],
  [
    '在弹簧下端**逐只挂**钩码（1→5 只）：F = 0.5、1.0、1.5、2.0、2.5 N，每挂一只等弹簧稳定。',
    '读指针示数 l，算伸长量 **x = l − l₀**：挂 1 只 l = **9.00 cm**、x = **2.00 cm**。',
    '依次记录 x = **2.00…10.00 cm**，算每组 F/x：**0.5 ÷ 0.02 = … = 25.0 N/m**，比值恒定。',
  ],
  [
    '建立坐标系：横轴伸长量 **x / cm**，纵轴弹力 **F / N**；把 5 组 (x, F) 逐点描出，连成**过原点的直线**。',
    '单弹簧：取三角形 Δx = 4.00 cm、ΔF = 1.0 N → **k₁ = ΔF/Δx = 25.0 N/m**。',
    '双弹簧并联（每根 25 N/m）：同一伸长下 F 变为 2 倍，图线更陡 → **k_eff = k₁ + k₂ = 50.0 N/m**。',
  ],
  [
    '误区 A：伸长量 **x = l − l₀**，不是弹簧长度 l（l = 9.00 cm → x = 2.00 cm）。',
    '误区 B：并联**更硬**，**k_eff = k₁ + k₂**（25 + 25 = 50 N/m），不是变小。',
    '误区 C：必须在**弹性限度内**（本台 x ≤ 10.00 cm < 12 cm），超过后图线弯曲、不再是正比。',
  ],
]

const STEP_NOTES = [
  [
    '**先测原长**再挂钩码：原长是竖直悬挂、不挂钩码时的长度。',
    '刻度尺竖直、靠近但不接触弹簧；视线与指针**平视**，不斜视。',
    '**等弹簧静止**再读数：此时 F弹 与钩码重力 G 才大小相等、方向相反。',
  ],
  [
    '挂上钩码等弹簧**稳定**（不振动）后再读数；不要用手拉弹簧。',
    '伸长量 **x = l − l₀**：代入的是伸长量，不是弹簧长度 l。',
    '每只钩码 50 g，g = 10 N/kg → **G = 0.5 N**；单位 N 与 cm 不要混用。',
  ],
  [
    '纵轴 F、横轴 x，标清物理量和**单位**；图线要**过原点**、不能连成折线。',
    '求斜率的两直角边尽量**取大**并用坐标轴刻度读数；**cm ÷ 100 化成 m**。',
    '并联时**两簧伸长相同**，各出力 k₁x、k₂x → 斜率是两者之和，不是平均值。',
  ],
  [
    'l₀ 取竖直悬挂、不挂钩码时的读数（不是水平原长，也不是 l）。',
    '并联：k_eff = k₁ + k₂ 更大（更硬）；不是 1/k 相加（那是串联）。',
    '弹性限度：超过后弹簧不能恢复原长，F 与 x 不再成正比。',
  ],
]

const CONCLUSION = [
  '先测**原长**：竖直悬挂、不挂钩码稳定时指针读数 **l₀ = 7.00 cm**；刻度尺竖直贴近，**估读到 0.01 cm**。\n挂 1 只钩码（**0.5 N**）静止：**F弹 = G = 0.5 N**，指针 9.00 cm，**x = l − l₀ = 2.00 cm**。',
  'n 只钩码（F = 0.5n N）→ 伸长量 **x = 2.00n cm**，指针 l = 7.00 + 2.00n cm。\n各组 **F/x = 25.0 N/m 恒定** → 弹力与伸长量成**正比**（弹性限度内）。',
  '5 个点在一条**过原点**的倾斜直线上，**斜率 = k**：Δx = 4.00 cm、ΔF = 1.0 N → **k₁ = 25.0 N/m**。\n双弹簧并联：同一伸长下 F = k₁x + k₂x → **k_eff = k₁ + k₂ = 50.0 N/m**，图线更陡。',
  '伸长量 **x = l − l₀**（不是 l）；**并联 k_eff = k₁ + k₂**（更大、更硬）。\n在**弹性限度内**（本台 x ≤ 10.00 cm < 12 cm）才有 **F = kx**，图线过原点、斜率 = k。',
]

const HANDS_ON = {
  goal: '在 NB 同款写实实验台上自己动手：4 件器材按顺序装配（悬挂横条 → 刻度尺 → 弹簧 → 钩码 ×5）→ 点「📏 测原长 l₀」（不挂钩码，指针 7.00 cm）→ 选模式「单弹簧 / 双弹簧并联」与「每根 k = 25 / 50 N/m」→ 用「＋挂 1 只 / ↩ 取下 1 只」调整钩码数（0–5 只，每只 0.5 N，弹簧带过冲-阻尼伸长）→ 等稳定点「📌 读数并记录」（同一组合的同一钩码数去重）→ 本组合满 4 组点「📈 作 F-x 图像」：描点 → 最小二乘拟合直线 → 斜率三角形 → 读 k̂、截距、R² → 「✓ 得出结论」→「💾 导出 CSV」导出全部记录',
  apparatus: [
    '深灰暗场 + 橙木实验桌（NB 封面同款透视桌面、前围板与桌腿）+ 桌上 5 只银色「50g」钩码（未挂在弹簧上时留在桌上）',
    '悬挂横条（橙木条，宽 72 px ≈ 4.5 cm，底带 1–2 个银色挂环）+ 银色螺旋弹簧（11 圈，线圈随伸长变疏，底钩带指针）',
    '双弹簧并联：横条右侧挂第二根同款弹簧（轴线相距 32 px = 2 cm，线圈不重叠），两簧底钩间有银色连接横杆（钩码挂在横杆中点）→ 两簧伸长始终相同',
    '灰色金属刻度尺：竖直紧靠弹簧右侧不接触，0 在上、20 在下，16 px/cm，1 cm 数字 + 0.5 cm 刻度，读数估读到 0.01 cm',
    '每只钩码 50 g ≈ 0.5 N（g = 10 N/kg）；静止时 F弹 = G = 0.5n N；伸长 x = F/k_eff：单·25 → 2.00 cm/只，并·25 → 1.00 cm/只，单·50 → 1.00 cm/只，并·50 → 0.50 cm/只',
    '橙色水平辅助虚线穿过指针（并联时为连接横杆中线）高度 + 读数药丸标签 l₀ / l；右上 2×2 读数牌（等效 k_eff / 原长 l₀ / 指针读数 l / 伸长量 x）',
    'F-x 坐标纸：横轴 x 0–12 cm（34 px/cm）、纵轴 F 0–3.0 N（72 px/N）；散点 + 橙色（单）或紫色（并联）拟合直线 + 斜率三角形 + 右侧结果卡（拟合斜率 k̂、截距、R²、结论）',
  ],
  steps: [
    '按顺序装配 4 件器材（点器材卡或「▶ 装下一件」；顺序不对会有提示，虚线框高亮下一件）',
    '点「📏 测原长 l₀」：不挂钩码时指针读数 7.00 cm，记为 l₀（没测 l₀ 就挂钩码或记录会被拦下）',
    '在「🔀 模式与每根劲度 k」里选 单弹簧 / 双弹簧并联 与 每根 k = 25 / 50 N/m；切换后回到 l₀，已记数据保留并按组合分开',
    '点「＋挂 1 只」等弹簧稳定（动画中记录会被拦）→ 点「📌 读数并记录」；换不同钩码数至少测 4 组',
    '点「📈 作 F-x 图像」看描点 → 拟合直线 → 斜率三角形 → 点「✓ 得出结论」；「💾 导出 CSV」导出全部记录；「↺ 重置本台」清空一切',
  ],
  note: '口径（hookeLawModel.js 唯一来源）：弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 l₀ = 7.00 cm；每只钩码 50 g，g = 10 N/kg → 0.5 N/只（静止二力平衡 F弹 = G）；每根弹簧劲度系数 k = 25 / 50 N/m 两档；单弹簧 k_eff = k，双弹簧并联 k_eff = k₁ + k₂ = 2k（两根弹簧伸长量相同，各出力 kx）；n 只钩码：F = 0.5n N、x = F/k_eff、l = l₀ + x；4 种组合 5 只钩码最大伸长 10.00 cm < 弹性限度 12 cm。F-x 图用带截距最小二乘拟合（理想数据斜率 = k_eff、截距 0、R² = 1）；CSV 导出全部记录（含模式、每根 k、等效 k_eff、n、F、l、x(cm)、x(m)、F/x）。器材外形对照 NB 模板页「弹簧伸长量和拉力的关系」封面折算，PPC = 16 px/cm，与 Tab2 同一套画法；并联仅追加第二根同款弹簧与银色连接横杆。',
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

/* 按时间标记逐只挂钩码（单弹簧 k = 25 N/m）：marks 为每次加挂的时刻 */
function seqState(t, marks) {
  let n = 0
  for (let i = 0; i < marks.length; i += 1) {
    const m = marks[i]
    if (t < m) break
    if (t < m + ANIM) {
      const from = readingCmFor(K_SINGLE, 'single', i)
      const to = readingCmFor(K_SINGLE, 'single', i + 1)
      return { n: i + 1, pointerCm: from + (to - from) * springEase((t - m) / ANIM), animating: true }
    }
    n = i + 1
  }
  return { n, pointerCm: readingCmFor(K_SINGLE, 'single', n), animating: false }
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

/* 放大的读数牌（设计坐标） */
function readCard(ctx, l, xval, title = '指针读数 l') {
  const bx = -150
  const by = -116
  const bw = 162
  const bh = 54
  card(ctx, bx, by, bw, bh, { r: 9, fill: 'rgba(255,255,255,0.97)', stroke: '#FFB74D', lw: 1.3 })
  txt(ctx, title, bx + 9, by + 12, { color: '#78909C', fs: 8.6, weight: 800 })
  txt(ctx, `l = ${l.toFixed(2)} cm`, bx + bw - 9, by + 12, { color: COL.orange, fs: 10.8, weight: 900, align: 'right', font: MONO })
  txt(ctx, `x = l − l₀ = ${Math.max(0, xval).toFixed(2)} cm`, bx + 9, by + 31, { color: '#1B5E20', fs: 10.2, weight: 800, font: MONO })
  txt(ctx, '估读到 0.01 cm · 视线平视', bx + 9, by + 45, { color: '#90A4AE', fs: 7.8, weight: 700 })
}

function drawArrow(ctx, x1, y1, x2, y2, color, lw = 3.2) {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  ctx.save()
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = lw
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x1, y1)
  ctx.lineTo(x2 - Math.cos(ang) * 7, y2 - Math.sin(ang) * 7)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x2, y2)
  ctx.lineTo(x2 - 11 * Math.cos(ang - 0.42), y2 - 11 * Math.sin(ang - 0.42))
  ctx.lineTo(x2 - 11 * Math.cos(ang + 0.42), y2 - 11 * Math.sin(ang + 0.42))
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

/* ① 静止钩码的受力矢量：向下 F拉 = G = 0.5 N（红），向上 F弹 = 0.5 N（绿）——二力平衡 */
function drawForcePair(ctx, pointerCm) {
  const pointerY = pointerCm * SF_PPC
  const hx = VIEW.tx + VIEW.k * (SF_SPRING_X - 1)
  const hy = VIEW.ty + VIEW.k * (pointerY + 30) // 挂在弹簧底钩下的那只钩码下沿
  drawArrow(ctx, hx, hy, hx, hy + 42, COL.red)
  drawArrow(ctx, hx, hy, hx, hy - 42, COL.green)
  ctx.beginPath()
  ctx.arc(hx, hy, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = '#fff'
  ctx.fill()
  txt(ctx, 'F弹 = 0.5 N（向上）', hx + 8, hy - 29, { color: '#A5D6A7', fs: 8.8, weight: 800 })
  txt(ctx, 'F拉 = G = 0.5 N（向下）', hx + 8, hy + 34, { color: '#FFCDD2', fs: 8.8, weight: 800 })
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
  if (h < 24) return
  box(ctx, x, y, w, h, { fill, stroke, lw: 1.1, r: 8 })
  if (title) txt(ctx, title, x + 9, y + 13, { color: titleColor, fs: 9.2, weight: 900 })
  lines.forEach((ln, i) => {
    const fs = fitTxt(ctx, ln, w - 18, 8.8, 700)
    txt(ctx, ln, x + 9, y + (title ? 29 : 15) + i * 15, { color, fs, weight: 700 })
  })
}

/* ================================================================== */
/* ① 器材与平衡                                                        */
/* ================================================================== */
function step0View(t) {
  return seqState(t, S0_MARKS)
}

function drawStep0(ctx, t) {
  const v = step0View(t)
  const stable = t >= S0_MARKS[0] + ANIM
  drawStageRig(ctx, { n: v.n, pointerCm: v.pointerCm, showGuide: true, guideTag: null })
  readCard(ctx, v.pointerCm, v.pointerCm - L0_CM)
  if (stable) drawForcePair(ctx, v.pointerCm)

  if (t < S0_MARKS[0]) leftBadge(ctx, '🤔 为什么先测原长 l₀？挂 1 只钩码静止时受哪两个力？', 'info')
  else if (v.animating) leftBadge(ctx, '＋挂第 1 只钩码：F拉 = G = 0.5 N，弹簧伸长中…', 'calc')
  else leftBadge(ctx, '✓ 静止：F弹 = G = 0.5 N（向上 = 向下），指针 9.00 cm → x = 2.00 cm', 'good')

  const { x, w, y0 } = panelHead(ctx, '① 器材与平衡', '先测原长 l₀ → 挂 1 只钩码看二力平衡（等稳定、平视读数）')
  const rows = [
    [true, COL.blue, '竖直悬挂、不挂钩码：读数 = 原长', 'l₀ = 7.00 cm（消除弹簧自重的影响）'],
    [t >= S0_MARKS[0], COL.orange, '挂 1 只钩码（G = 0.5 N）：伸长 2.00 cm', '静止时指针 l = 9.00 cm → x = l − l₀ = 2.00 cm'],
    [stable, COL.red, '二力平衡：F弹 = G = 0.5 N', '重力向下、弹力向上，大小相等、方向相反'],
    [t >= 4.4, COL.teal, '钩码越多，伸长越多 → 弹力越大', '猜想（胡克定律）：F 与伸长量 x 成正比'],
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
  if (t < S0_MARKS[0]) { pl = ['不挂钩码、竖直悬挂：指针指在 7.00 cm', '原长 l₀ = 7.00 cm（不是水平测的原长）']; tone = 'info' }
  else if (v.animating) { pl = ['＋挂第 1 只钩码：F拉 = G = 0.5 N', '等弹簧稳定、不振动后再读数']; tone = 'info' }
  else { pl = ['1 只钩码：l = 9.00 cm，x = l − l₀ = 2.00 cm', '静止二力平衡：F弹 = G = 0.5 N，方向相反']; tone = 'calc' }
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
  if (t < S1_MARKS[0]) leftBadge(ctx, '🤔 挂上钩码，指针会下移到哪里？伸长量与 F 成正比吗？', 'info')
  else if (v.animating) leftBadge(ctx, `＋挂第 ${v.n} 只钩码：F = ${fmtF(forceFor(v.n))}，弹簧伸长中…`, 'calc')
  else leftBadge(ctx, `✓ ${v.n} 只钩码：l = ${fmtL(v.pointerCm)} → x = ${fmtX(xNow)} → F/x = 25.0 N/m`, 'good')

  const { x, w, y0 } = panelHead(ctx, '② 挂钩码、读数记录（单弹簧 k = 25 N/m）', 'F = 0.5n N · l = 7.00 + 2.00n cm · x = l − l₀')
  const rh = 44
  const gap = 6
  SINGLE_ROWS.forEach((r, i) => {
    const lit = t >= S1_MARKS[i]
    rowBig(ctx, x, y0 + i * (rh + gap), w, rh, lit, S1_ACCENT[i], `${r.n} 只 · F = ${fmtF(r.F)}`, `l = ${fmtL(r.l)}`, `x = ${fmtX(r.x)}`)
  })
  const ny = y0 + 5 * (rh + gap) + 1
  noteBox(ctx, x, ny, w, 188 - ny, '', [
    '每组 F/x：0.5÷0.02 = 1.0÷0.04 = … = 25.0 N/m',
    '比值恒定 → 弹力 F 与伸长量 x 成正比（F ∝ x）',
  ], { fill: '#E8F5E9', stroke: '#A5D7A7', color: '#1B5E20' })

  let pl
  let tone
  if (t < S1_MARKS[0]) { pl = ['挂 1 只钩码：F = 0.5 N', '等弹簧稳定后再读指针示数']; tone = 'info' }
  else if (v.animating) { pl = [`＋挂第 ${v.n} 只钩码：F = ${fmtF(forceFor(v.n))}`, '等弹簧稳定、不振动后再读数']; tone = 'info' }
  else { pl = [`${v.n} 只钩码：F = ${fmtF(forceFor(v.n))} · l = ${fmtL(v.pointerCm)}`, `x = l − l₀ = ${fmtX(xNow)} → F/x = 25.0 N/m（各组相同）`]; tone = 'calc' }
  plate(ctx, pl, tone)
}

/* ================================================================== */
/* ③ F-x 图像与并联                                                    */
/* ================================================================== */
function step2View(t) {
  const raw = (t - S2_P0) / S2_SPAN
  const p = Math.max(0, Math.min(1, raw))
  return {
    p,
    s0: p >= 0 && p < 0.25,
    s0line: p >= 0.25 && p < 0.41,
    s0tri: p >= 0.41 && p < 0.5,
    s1: p >= 0.5 && p < 0.75,
    s1line: p >= 0.75 && p < 0.91,
    s1tri: p >= 0.91 && p < 1,
    done: p >= 1,
  }
}

function drawStep2(ctx, t) {
  const v = step2View(t)
  drawHlGraph(ctx, {
    frame: GRAPH_FRAME,
    p: Math.max(0.001, v.p),
    showCards: false,
    series: [
      { rows: SINGLE_ROWS, slope: K_SINGLE, intercept: 0, color: COL.orange, name: '单弹簧 k₁ = 25 N/m' },
      { rows: PAR_ROWS, slope: K_PAR, intercept: 0, color: COL.purple, name: '双弹簧并联 k_eff = 50 N/m' },
    ],
  })

  if (t < S2_P0) leftBadge(ctx, '🤔 单弹簧 k₁ = 25 N/m；两根相同弹簧并联后，F-x 图线有什么不同？', 'info')
  else if (v.s0) leftBadge(ctx, '单弹簧：描点 (2.0, 0.5) (4.0, 1.0) … (10.0, 2.5)', 'calc')
  else if (v.s0line) leftBadge(ctx, '单弹簧：过原点连线 → F 与 x 成正比', 'calc')
  else if (v.s0tri) leftBadge(ctx, '单弹簧斜率：Δx = 4.00 cm、ΔF = 1.0 N → k₁ = 25.0 N/m', 'calc')
  else if (v.s1) leftBadge(ctx, '双弹簧并联：描点 (1.0, 0.5) (2.0, 1.0) … (5.0, 2.5)', 'calc')
  else if (v.s1line) leftBadge(ctx, '并联：过原点连线 → 同一伸长量下弹力是单弹簧的 2 倍', 'calc')
  else if (v.s1tri) leftBadge(ctx, '并联斜率：Δx = 2.00 cm、ΔF = 1.0 N → k_eff = 50.0 N/m', 'calc')
  else leftBadge(ctx, '✓ 并联：k_eff = k₁ + k₂ = 25 + 25 = 50.0 N/m，图线更陡（更硬）', 'good')

  const { x, w, y0 } = panelHead(ctx, '③ F-x 图像：单弹簧 vs 并联', '描点 → 过原点连线 → 斜率三角形 → k_eff = k₁ + k₂')
  const th = 108
  box(ctx, x, y0, w, th, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.2, r: 9 })
  txt(ctx, '📋 数据表（单弹簧 k₁ = 25 N/m，l₀ = 7.00 cm）', x + 10, y0 + 12, { color: '#37474F', fs: 9.2, weight: 900 })
  txt(ctx, ' n   F/N   x/cm   F/x(N/m)', x + 12, y0 + 29, { color: '#90A4AE', fs: 9, weight: 700, font: MONO })
  SINGLE_ROWS.forEach((r, i) => {
    const lit = v.p >= 0.25 * ((i + 1) / SINGLE_ROWS.length)
    txt(ctx, `${r.n}   ${r.F.toFixed(1)}   ${r.x.toFixed(2)}   ${(r.F / r.xm).toFixed(1)}`, x + 12, y0 + 45 + i * 15, {
      color: lit ? '#1565C0' : '#B0BEC5', fs: 9.6, weight: lit ? 800 : 600, font: MONO,
    })
  })
  const ry = y0 + th + 6
  rowBig(ctx, x, ry, w, 46, v.p >= 0.41, COL.orange, '单弹簧 k₁ = ΔF / Δx', '= 1.0 N ÷ 0.04 m（Δx = 4.00 cm）', '25.0 N/m')
  rowBig(ctx, x, ry + 50, w, 46, v.p >= 0.91, COL.purple, '并联 k_eff = ΔF / Δx', '= 1.0 N ÷ 0.02 m（Δx = 2.00 cm）', '50.0 N/m')
  const ny = ry + 50 + 46 + 6
  noteBox(ctx, x, ny, w, 188 - ny, '', [
    '两根相同的弹簧并联（每根 k₁ = k₂ = 25 N/m）：',
    '同一伸长量 x：F总 = k₁x + k₂x = (k₁ + k₂)x',
    '→ k_eff = k₁ + k₂ = 50.0 N/m；挂 1 只 0.5 N 只伸长 1.00 cm',
  ], { fill: '#F3E5F5', stroke: '#CE93D8', color: '#4A148C' })

  let pl
  let tone
  if (t < S2_P0) { pl = ['建立坐标系：横轴 x / cm，纵轴 F / N', '橙色：单弹簧 k₁ = 25 N/m → 斜率 25.0 N/m']; tone = 'info' }
  else if (v.p < 0.5) { pl = ['单弹簧 5 个点在一条过原点的直线上', 'Δx = 4.00 cm、ΔF = 1.0 N → k₁ = 25.0 N/m']; tone = 'calc' }
  else if (v.p < 1) { pl = ['双簧并联（每根 25 N/m）：同一 x 下 F 变为 2 倍', 'Δx = 2.00 cm、ΔF = 1.0 N → k_eff = 50.0 N/m']; tone = 'calc' }
  else { pl = ['并联：k_eff = k₁ + k₂ = 25 + 25 = 50.0 N/m', '同一伸长量下 F 变为 2 倍 → 图线更陡（更硬）']; tone = 'good' }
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
    drawStageRig(ctx, { n: 1, pointerCm: readingCmFor(K_SINGLE, 'single', 1), showGuide: true, guideTag: null })
    readCard(ctx, readingCmFor(K_SINGLE, 'single', 1), readingCmFor(K_SINGLE, 'single', 1) - L0_CM, '指针读数 l（不是 x）')
  } else if (v.idx === 1) {
    const l2 = readingCmFor(K_SINGLE, 'parallel', 2)
    drawStageRig(ctx, { n: 2, pointerCm: l2, parallel: true, showGuide: true, guideTag: null })
    readCard(ctx, l2, l2 - L0_CM, '并联 · 2 只钩码读数 l')
  } else {
    drawHlGraph(ctx, {
      frame: GRAPH_FRAME, p: 1, showCards: false,
      series: [{ rows: SINGLE_ROWS, slope: K_SINGLE, intercept: 0, color: COL.orange, name: '单弹簧 k₁ = 25 N/m' }],
    })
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
  else plate(ctx, ['🤔 先自己判断：这个说法对吗？', '提示：伸长量怎么算、并联 k 怎么变、弹性限度'], 'info')
}

/* ---------------- 底栏一句话（跟随演示节拍，不提前剧透） ---------------- */
function footText(step, t) {
  if (step === 0) {
    if (t < S0_MARKS[0]) return '🤔 为什么要先测原长？——原长 l₀ 必须取“竖直悬挂、不挂钩码”时指针的读数：本台 l₀ = 7.00 cm'
    const v = step0View(t)
    if (v.animating) return '＋挂第 1 只钩码（F拉 = G = 0.5 N）：弹簧被拉长、指针下移，等它稳定、不振动后再读数'
    return '静止平衡：向下的拉力 F拉 = G = 0.5 N 与向上的弹力 F弹 大小相等、方向相反 → F弹 = 0.5 N，指针 9.00 cm，x = 2.00 cm'
  }
  if (step === 1) {
    if (t < S1_MARKS[0]) return '🤔 挂上钩码，指针会下移到哪里？——每只钩码 50 g ≈ 0.5 N，先看挂 1 只时指针的读数'
    const v = step1View(t)
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceFor(v.n))}）：弹簧正在伸长——等稳定后再读数，读数估读到 0.01 cm`
    const r = rowFor(K_SINGLE, 'single', v.n)
    return `${r.n} 只钩码：F = ${fmtF(r.F)}，l = ${fmtL(r.l)}，x = ${fmtX(r.x)} → F/x = ${(r.F / r.xm).toFixed(1)} N/m（各组比值相同 → F ∝ x）`
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return '🤔 单弹簧 k₁ = 25 N/m；两根相同的弹簧并联后，F-x 图线会变化吗？——建立 F-x 坐标系对比两条图线'
    if (v.s0) return '单弹簧描点：横轴伸长量 x（cm）、纵轴弹力 F（N），把 (2.00, 0.5)、(4.00, 1.0)… 逐点描出'
    if (v.s0line) return '单弹簧连线：五个点在一条过原点的直线上——弹力 F 与伸长量 x 成正比'
    if (v.s0tri) return '单弹簧求斜率：Δx = 8.00 − 4.00 = 4.00 cm，ΔF = 2.0 − 1.0 = 1.0 N → k₁ = ΔF/Δx = 25.0 N/m'
    if (v.s1) return '双弹簧并联描点：每挂 1 只 0.5 N 钩码只伸长 1.00 cm → (1.00, 0.5)、(2.00, 1.0)…(5.00, 2.5)'
    if (v.s1line) return '并联连线：同一伸长量 x 下，两根弹簧各出力 25x，总弹力 F = 25x + 25x = 50x → 图线更陡'
    if (v.s1tri) return '并联求斜率：Δx = 4.00 − 2.00 = 2.00 cm，ΔF = 2.0 − 1.0 = 1.0 N → k_eff = ΔF/Δx = 50.0 N/m'
    return 'k_eff = k₁ + k₂ = 25 + 25 = 50.0 N/m：并联更硬，同一伸长量下弹力是单弹簧的 2 倍，图线斜率更大'
  }
  const v3 = step3View(t)
  if (v3.reveal) {
    return [
      '易错 A：伸长量 x = l − l₀ = 9.00 − 7.00 = 2.00 cm——不是弹簧长度 l；用 l 作横轴图线不过原点（截距 7.00 cm）',
      '易错 B：两根弹簧并联更硬：k_eff = k₁ + k₂ = 25 + 25 = 50 N/m——每只 0.5 N 钩码只伸长 1.00 cm',
      '易错 C：必须在弹性限度内（本台 x ≤ 10.00 cm < 12 cm）——超过后弹簧不能恢复原长、F-x 图线弯曲',
    ][v3.idx]
  }
  return '🤔 想一想：这个说法对吗？结合左侧演示的读数与图线来判断，稍后揭晓正确说法'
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
/* 手机横屏 clean 版（640×352 设计区，铺满 604×332 画布）               */
/* ================================================================== */
const CLEAN_VIEW_W = 640
const CLEAN_TOP = -126
const CLEAN_TITLES = [
  '① 器材与平衡：为什么先测原长 l₀？',
  '② 挂钩码读数：F 与伸长量 x 成正比吗？',
  '③ F-x 图像：单弹簧 vs 双簧并联',
  '④ 易错辨析：长度、并联 k、弹性限度',
]
const CLEAN_TONE = {
  info: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  calc: { fill: 'rgba(227,242,253,0.97)', stroke: '#90CAF9', color: '#0D47A1' },
  ok: { fill: 'rgba(232,245,233,0.97)', stroke: '#81C784', color: '#2E7D32' },
  warn: { fill: 'rgba(255,248,231,0.97)', stroke: '#E6C37A', color: '#8A5A00' },
}
const CLEAN_CONDS = [
  '竖直悬挂、不挂钩码：l₀ = 7.00 cm · 挂 1 只 0.5 N 钩码 → F弹 = G',
  '每只钩码 0.5 N · 每挂 1 只伸长 2.00 cm · l = 7.00 + 2.00n cm',
  '单弹簧 k₁ = 25 N/m · 双簧并联 k_eff = k₁ + k₂ = 50 N/m',
  '3 个常见错误说法 · 先想一想再看解析',
]
const CLEAN_S3 = [
  {
    tag: '误区 A · 长度与伸长量', accent: '#C62828',
    q: '弹簧长 9.00 cm，伸长量就是 9.00 cm？',
    ans: '✗ 伸长量 x = l − l₀ = 2.00 cm',
    body: 'l 是弹簧总长度（指针读数），x 是相对原长的变化量；把 l 当 x 描点，图线不过原点、横轴截距是 l₀ = 7.00 cm。',
    calc: ['l = 9.00 cm，l₀ = 7.00 cm', 'x = l − l₀ = 2.00 cm ≠ 9.00 cm'],
    tip: '记住：x = l − l₀，伸长量不是弹簧长度',
  },
  {
    tag: '误区 B · 并联的 k', accent: '#6A1B9A',
    q: '两根弹簧并起来更软，劲度系数会变小？',
    ans: '✗ 并联更硬：k_eff = k₁ + k₂ = 50 N/m',
    body: '并联两簧伸长相同为 x，各出力 k₁x、k₂x，总弹力 F = (k₁ + k₂)x → k_eff = 50 N/m，每只钩码只伸长 1.00 cm。',
    calc: ['k_eff = 25 + 25 = 50 N/m', '并·25：0.5 N → 1.00 cm；单·25：2.00 cm'],
    tip: '记住：并联 k = k₁ + k₂（更硬）；串联才更软',
  },
  {
    tag: '误区 C · 弹性限度', accent: '#E65100',
    q: '钩码挂得越多越好，超过弹性限度也是直线？',
    ans: '✗ 弹性限度内才成正比：x ≤ 12 cm',
    body: '超过弹性限度弹簧发生塑性形变、不能恢复原长，F 与 x 不再成正比，F-x 图线会弯曲；本台最多挂 5 只。',
    calc: ['x_max = 12.00 cm', '单·25 挂 5 只：x = 10.00 cm < 12 cm ✓'],
    tip: '记住：在弹性限度内挂钩码，形变才能完全恢复',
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
  cFit(ctx, CLEAN_TITLES[step], -302, -109, 330, { fs: 11.5, weight: 900, color: '#ECEFF1', minFs: 10.2 })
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
    if (v.animating) return ['＋挂第 1 只：F拉 = G = 0.5 N，伸长中…', 'calc']
    return ['✓ 1 只：l = 9.00 cm → x = 2.00 cm，F弹 = G', 'ok']
  }
  if (step === 1) {
    const v = step1View(t)
    if (t < S1_MARKS[0]) return ['待演示：挂钩码后指针移到哪？', 'info']
    if (v.animating) return [`＋挂第 ${v.n} 只：F = ${fmtF(forceFor(v.n))}，伸长中…`, 'calc']
    return [`✓ ${v.n} 只：l = ${fmtL(v.pointerCm)} · x = ${fmtX(v.pointerCm - L0_CM)}`, 'ok']
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return ['待演示：并联后 F-x 图线怎么变？', 'info']
    if (v.s0) return ['单弹簧：描 5 个点 (x, F)', 'info']
    if (v.s0line) return ['单弹簧：过原点连线 → F ∝ x', 'ok']
    if (v.s0tri) return ['单弹簧：Δx = 4.00 cm，ΔF = 1.0 N', 'info']
    if (v.s1) return ['双簧并联：描 5 个点 (x, F)', 'info']
    if (v.s1line) return ['并联：同一 x 下 F 是单簧的 2 倍', 'ok']
    if (v.s1tri) return ['并联：Δx = 2.00 cm，ΔF = 1.0 N', 'info']
    return ['✓ 并联 k_eff = 50.0 N/m，图线更陡', 'ok']
  }
  const v3 = step3View(t)
  const letter = ['A', 'B', 'C'][v3.idx]
  const short = ['长度与伸长量', '并联的 k', '弹性限度'][v3.idx]
  if (!v3.reveal) return [`易错 ${letter} · ${short}：先想一想对吗？`, 'warn']
  return [
    ['✓ 误区 A：x = l − l₀ = 2.00 cm', 'ok'],
    ['✓ 误区 B：并联更硬 k_eff = 50 N/m', 'ok'],
    ['✓ 误区 C：弹性限度内 x ≤ 12 cm', 'ok'],
  ][v3.idx]
}
function cleanFoot(step, t) {
  if (step === 0) {
    if (t < S0_MARKS[0]) return '🤔 为什么先测原长？竖直悬挂、不挂钩码稳定时指针读数 l₀ = 7.00 cm'
    const v = step0View(t)
    if (v.animating) return '＋挂第 1 只钩码（F拉 = G = 0.5 N）：等弹簧稳定、不振动后再读数'
    return '静止二力平衡：F弹 = G = 0.5 N；l = 9.00 cm，x = l − l₀ = 2.00 cm'
  }
  if (step === 1) {
    if (t < S1_MARKS[0]) return '🤔 挂上钩码，指针会下移到哪里？每只钩码 50 g ≈ 0.5 N'
    const v = step1View(t)
    if (v.animating) return `＋挂第 ${v.n} 只钩码（F = ${fmtF(forceFor(v.n))}）：等弹簧稳定后再读数，估读到 0.01 cm`
    const r = rowFor(K_SINGLE, 'single', v.n)
    return `${r.n} 只：F = ${fmtF(r.F)}，l = ${fmtL(r.l)}，x = ${fmtX(r.x)} → F/x = 25.0 N/m`
  }
  if (step === 2) {
    const v = step2View(t)
    if (t < S2_P0) return '🤔 单弹簧 k₁ = 25 N/m；双簧并联后 F-x 图线会怎么变？'
    if (v.s0) return '单弹簧描点：横轴 x/cm、纵轴 F/N，逐点描出 (2.0, 0.5) … (10.0, 2.5)'
    if (v.s0line) return '单弹簧连线：5 个点在一条过原点的直线上 → F 与 x 成正比'
    if (v.s0tri) return '单弹簧斜率：Δx = 4.00 cm、ΔF = 1.0 N → k₁ = 25.0 N/m'
    if (v.s1) return '双簧并联描点：每挂 1 只只伸长 1.00 cm → (1.0, 0.5) … (5.0, 2.5)'
    if (v.s1line) return '并联连线：同一伸长量 x 下 F = 25x + 25x = 50x → 图线更陡'
    if (v.s1tri) return '并联斜率：Δx = 2.00 cm、ΔF = 1.0 N → k_eff = 50.0 N/m'
    return 'k_eff = k₁ + k₂ = 25 + 25 = 50.0 N/m：并联更硬，同一 x 下 F 是单弹簧的 2 倍'
  }
  const v3 = step3View(t)
  if (!v3.reveal) return '🤔 想一想：这个说法对吗？结合左侧演示的读数与图线判断，稍后揭晓'
  return [
    '易错 A：x = l − l₀ = 9.00 − 7.00 = 2.00 cm——伸长量不是弹簧长度 l',
    '易错 B：并联更硬 k_eff = k₁ + k₂ = 25 + 25 = 50 N/m——每只只伸长 1.00 cm',
    '易错 C：弹性限度内 x ≤ 10.00 cm < 12 cm——超过后不能恢复原长、图线弯曲',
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

/* ---------- ① 器材与平衡 ---------- */
function drawCleanStep0(ctx, t) {
  const v = step0View(t)
  const stable = t >= S0_MARKS[0] + ANIM
  drawCleanApparatusBlock(ctx, { n: v.n, pointerCm: v.pointerCm })
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  txt(ctx, '① 器材与平衡', x + 12, y + 16, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, '先测原长 l₀ → 挂 1 只看二力平衡', x + 12, y + 31, { color: '#78909C', fs: 10.0, weight: 700 })
  const rows = [
    [true, COL.blue, '竖直悬挂、不挂钩码：读数 = 原长', 'l₀ = 7.00 cm（不是水平测的原长）'],
    [t >= S0_MARKS[0], COL.orange, '挂 1 只钩码 G = 0.5 N：伸长 2.00 cm', 'l = 9.00 cm → x = l − l₀ = 2.00 cm'],
    [stable, COL.red, '二力平衡：F弹 = G = 0.5 N', '重力向下、弹力向上，大小相等、方向相反'],
    [t >= 4.4, COL.teal, '钩码越多伸长越多 → 弹力越大', '猜想（胡克定律）：F 与伸长量 x 成正比'],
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
  cFit(ctx, `当前读数 · n = ${v.n} 只 · F拉 = ${fmtF(forceFor(v.n))}`, x + 19, top + 14, w - 38, { color: '#8A5A00', fs: 10.0, weight: 800, minFs: 9.8 })
  txt(ctx, `l = ${fmtL(v.pointerCm)}`, x + 18, top + 38, { color: COL.orange, fs: 12.4, weight: 900, font: MONO })
  txt(ctx, `x = ${fmtX(Math.max(0, v.pointerCm - L0_CM))}`, x + w - 18, top + 38, { color: COL.green, fs: 12.4, weight: 900, align: 'right', font: MONO })
  txt(ctx, stable ? '静止：F弹 = G = 0.5 N（方向相反）' : 'x = l − l₀（伸长量，不是弹簧长度 l）', x + 18, top + 53, { color: '#8A5A00', fs: 10.0, weight: 700 })
}

/* ---------- ② 挂钩码、读数 ---------- */
function drawCleanStep1(ctx, t) {
  const v = step1View(t)
  drawCleanApparatusBlock(ctx, { n: v.n, pointerCm: v.pointerCm })
  const x = 16; const y = -60; const w = 298; const h = 242
  cPanel(ctx, x, y, w, h)
  txt(ctx, '② 挂钩码、读数记录', x + 12, y + 16, { color: '#263238', fs: 11.4, weight: 900 })
  txt(ctx, 'F = 0.5n N · l = 7.00 + 2.00n cm · x = l − l₀', x + 12, y + 31, { color: '#78909C', fs: 10.0, weight: 700 })
  SINGLE_ROWS.forEach((r, i) => {
    const lit = t >= S1_MARKS[i]
    const accent = S1_ACCENT[i]
    const ry = y + 40 + i * 35
    cPanel(ctx, x + 10, ry, w - 20, 31, { fill: lit ? '#FFFFFF' : '#F8FAFC', stroke: lit ? accent : '#E3EAF2', lw: lit ? 1.4 : 1.0, r: 7 })
    if (lit) { rr(ctx, x + 10, ry + 4, 3.4, 23, 1.7); ctx.fillStyle = accent; ctx.fill() }
    cFit(ctx, `${r.n} 只 · F=${fmtF(r.F)}`, x + 18, ry + 16, 112, { color: lit ? '#263238' : '#90A4AE', fs: 10.4, weight: 800, font: MONO, minFs: 9.8 })
    cFit(ctx, `l=${fmtL(r.l)} → x=${fmtX(r.x)}`, x + w - 18, ry + 16, 162, { color: lit ? accent : '#B0BEC5', fs: 10.4, weight: 800, align: 'right', font: MONO, minFs: 9.6 })
  })
  cPanel(ctx, x + 10, y + 214, w - 20, 22, { fill: '#E8F5E9', stroke: '#A5D7A7', lw: 1.0, r: 7 })
  cFit(ctx, 'F/x 恒为 25.0 N/m → F 与 x 成正比（F ∝ x）', x + w / 2, y + 225, w - 36, { color: '#1B5E20', fs: 10.2, weight: 900, align: 'center', minFs: 10.0 })
}

/* ---------- ③ F-x 图像（clean 自绘：单/并联双图线，或单图线） ---------- */
function drawCleanGraph(ctx, frame, p, opts = {}) {
  const { active = true, panelW = 0, dual = false, title = '③ F-x 图像：单弹簧 vs 双并联', tag = '' } = opts
  const { x, y, w, h } = frame
  cPanel(ctx, x, y, w, h, { fill: '#FFFFFF', stroke: '#CFD8DC', lw: 1.2 })
  txt(ctx, title, x + 14, y + 17, { color: '#263238', fs: 11.4, weight: 900 })
  if (tag) txt(ctx, tag, x + w - 12, y + 17, { color: '#E65100', fs: 10.6, weight: 900, align: 'right', font: MONO })
  const panelX = panelW ? x + w - panelW - 12 : null
  const rightBound = panelW ? panelX - 14 : x + w - 14
  const ox = x + 52
  const oy = y + h - 30
  const XU = Math.min(34, (rightBound - ox) / 12)
  const FU = 48
  const px = (cm) => ox + cm * XU
  const py = (F) => oy - F * FU
  const XMAX = 12
  const YMAX = 3.0
  const show = active ? p : 0
  const done = dual && show >= 1

  // 网格（1 cm × 0.5 N）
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
  txt(ctx, 'F / N', px(0) + 7, py(YMAX) - 7, { color: '#1565C0', fs: 10.6, weight: 800, align: 'left' })

  // 图例（双图线时画在坐标区上方空白处）
  if (dual) {
    const lx = px(0) + 38
    const items = [
      { name: '单弹簧 k₁ = 25 N/m', color: COL.orange },
      { name: '双簧并联 k_eff = 50 N/m', color: COL.purple },
    ]
    items.forEach((it, i) => {
      const ly = y + 30 + i * 15
      ctx.save()
      ctx.strokeStyle = it.color
      ctx.lineWidth = 2.4
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(lx, ly + 6); ctx.lineTo(lx + 16, ly + 6); ctx.stroke()
      ctx.restore()
      txt(ctx, it.name, lx + 21, ly + 9.6, { color: it.color, fs: 10.2, weight: 800 })
    })
  }

  // ① 单弹簧图线（橙）：描点 → 过原点连线 → 斜率三角形
  const nS = SINGLE_ROWS.length
  if (show > 0.25) {
    const frac = Math.min(1, (show - 0.25) / 0.16)
    const xEnd = Math.min(XMAX, (YMAX / K_SINGLE) * 100) * frac
    ctx.save()
    ctx.strokeStyle = COL.orange
    ctx.lineWidth = 2.3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(px(0), py(0))
    ctx.lineTo(px(xEnd), py((K_SINGLE * xEnd) / 100))
    ctx.stroke()
    ctx.restore()
  }
  // ② 双簧并联图线（紫）
  if (dual && show > 0.75) {
    const frac = Math.min(1, (show - 0.75) / 0.16)
    const xEnd = Math.min(XMAX, (YMAX / K_PAR) * 100) * frac
    ctx.save()
    ctx.strokeStyle = COL.purple
    ctx.lineWidth = 2.3
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(px(0), py(0))
    ctx.lineTo(px(xEnd), py((K_PAR * xEnd) / 100))
    ctx.stroke()
    ctx.restore()
  }
  // 单弹簧描点 + 数值标签
  SINGLE_ROWS.forEach((r, i) => {
    const th = ((i + 1) / nS) * 0.25
    if (show < th - 1e-6) return
    const cx = px(r.x); const cy = py(r.F)
    ctx.beginPath()
    ctx.arc(cx, cy, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = COL.orange
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.2
    ctx.stroke()
    // 窄图（单图线误区卡）坐标密、标注易相碰：只画点与三角形；双图线在并联合成三角形后隐藏单簧点标签（右表已列 5 组数据）
    if ((!dual && panelW === 0) || (dual && show >= 0.91)) return
    const lab = `${r.x.toFixed(1)}, ${r.F.toFixed(1)}`
    ctx.save()
    ctx.font = `800 10px ${MONO}`
    const lw = ctx.measureText(lab).width
    ctx.restore()
    const flip = cx + 6 + lw > frame.x + frame.w - 5
    txt(ctx, lab, flip ? cx - 6 : cx + 6, flip ? cy - 10 : cy + 12, { color: '#BF360C', fs: 10.0, weight: 800, align: flip ? 'right' : 'left', font: MONO })
  })
  // 并联描点（紫）
  if (dual) {
    PAR_ROWS.forEach((r, i) => {
      const th = 0.5 + ((i + 1) / nS) * 0.25
      if (show < th - 1e-6) return
      const cx = px(r.x); const cy = py(r.F)
      ctx.beginPath()
      ctx.arc(cx, cy, 4.0, 0, Math.PI * 2)
      ctx.fillStyle = COL.purple
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.2
      ctx.stroke()
    })
  }
  // 单弹簧斜率三角形：底边 4→8 cm，ΔF = 1.0 N
  if (show >= 0.41) {
    const x1 = 4; const x2 = 8
    const F1 = (K_SINGLE * x1) / 100; const F2 = (K_SINGLE * x2) / 100
    ctx.save()
    ctx.setLineDash([5, 3])
    ctx.strokeStyle = COL.orange
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(px(x1), py(F1)); ctx.lineTo(px(x2), py(F1)); ctx.lineTo(px(x2), py(F2))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    txt(ctx, 'Δx = 4.00 cm', (px(x1) + px(x2)) / 2, py(F1) + 36, { color: COL.orange, fs: 10.0, weight: 800, align: 'center', font: MONO })
    txt(ctx, 'ΔF = 1.0 N', px(x2) + 8, (py(F1) + py(F2)) / 2 + 3.5, { color: COL.orange, fs: 10.0, weight: 800, font: MONO })
  }
  // 并联斜率三角形：底边 2→4 cm，ΔF = 1.0 N
  if (dual && show >= 0.91) {
    const x1 = 2; const x2 = 4
    const F1 = (K_PAR * x1) / 100; const F2 = (K_PAR * x2) / 100
    ctx.save()
    ctx.setLineDash([5, 3])
    ctx.strokeStyle = COL.purple
    ctx.lineWidth = 1.8
    ctx.beginPath()
    ctx.moveTo(px(x1), py(F1)); ctx.lineTo(px(x2), py(F1)); ctx.lineTo(px(x2), py(F2))
    ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    txt(ctx, 'Δx = 2.00 cm', (px(x1) + px(x2)) / 2, py(F1) + 36, { color: COL.purple, fs: 10.0, weight: 800, align: 'center', font: MONO })
    txt(ctx, 'ΔF = 1.0 N', px(x2) + 8, (py(F1) + py(F2)) / 2 + 3.5, { color: COL.purple, fs: 10.0, weight: 800, font: MONO })
  }

  // 右侧数据表 + 两个 k 结果（仅全宽图）
  if (panelW) {
    const pw = panelW
    const py0 = y + 10
    cPanel(ctx, panelX, py0, pw, h - 20, { fill: '#F8FAFC', stroke: '#E3EAF2', lw: 1.0, r: 8 })
    txt(ctx, '📋 单弹簧 5 组数据', panelX + 10, py0 + 17, { color: '#263238', fs: 10.6, weight: 900 })
    const cols = [panelX + 22, panelX + 66, panelX + 116]
    ;['n', 'F/N', 'x/cm'].forEach((s, i) => txt(ctx, s, cols[i], py0 + 33, { color: '#90A4AE', fs: 10.0, weight: 800, align: 'center', font: MONO }))
    SINGLE_ROWS.forEach((r, i) => {
      const lit = show >= ((i + 1) / SINGLE_ROWS.length) * 0.25 - 1e-6
      const ry = py0 + 49 + i * 17
      const c = lit ? '#1565C0' : '#B0BEC5'
      txt(ctx, String(r.n), cols[0], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
      txt(ctx, r.F.toFixed(1), cols[1], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
      txt(ctx, r.x.toFixed(2), cols[2], ry, { color: c, fs: 10.2, weight: 800, align: 'center', font: MONO })
    })
    const ry0 = py0 + 126
    const ready1 = show >= 0.41
    const ready2 = show >= 0.91
    cPanel(ctx, panelX + 8, ry0, pw - 16, 88, { fill: done ? '#E8F5E9' : '#FFFFFF', stroke: done ? '#66BB6A' : '#E3EAF2', lw: 1.2, r: 8 })
    const cx = panelX + pw / 2
    cFit(ctx, '斜率 k = ΔF/Δx', cx, ry0 + 15, pw - 24, { color: done ? '#1B5E20' : '#90A4AE', fs: 10.0, weight: 800, align: 'center', minFs: 9.6 })
    cFit(ctx, ready1 ? 'k₁ = 25.0 N/m' : 'k₁ = —', cx, ry0 + 36, pw - 24, { color: ready1 ? COL.orange : '#B0BEC5', fs: 12.0, weight: 900, align: 'center', font: MONO, minFs: 10.5 })
    cFit(ctx, ready2 ? 'k_eff = 50.0 N/m' : 'k_eff = —', cx, ry0 + 56, pw - 24, { color: ready2 ? COL.purple : '#B0BEC5', fs: 12.0, weight: 900, align: 'center', font: MONO, minFs: 10.5 })
    let note = '描点 → 连线 → 三角形'
    if (done) note = '并联更硬 → 图线更陡'
    else if (show >= 0.5 && show < 0.75) note = '同一 x：F 是单簧 2 倍'
    else if (show >= 0.41 && show < 0.5) note = '单簧：ΔF/Δx = 25 N/m'
    else if (show >= 0.91) note = '并：ΔF/Δx = 50 N/m'
    else if (show >= 0.75) note = '并联：过原点连线'
    else if (show >= 0.25) note = '单簧：过原点连线'
    else if (show > 0) note = '先描单弹簧 5 个点'
    cFit(ctx, note, cx, ry0 + 74, pw - 24, { color: done ? '#1B5E20' : '#78909C', fs: 10.0, weight: 800, align: 'center', minFs: 9.6 })
  }
}

function drawCleanStep2(ctx, t) {
  const v = step2View(t)
  drawCleanGraph(ctx, { x: -314, y: -60, w: 628, h: 242 }, v.p, { active: t >= S2_P0, panelW: 158, dual: true })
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
  cFit(ctx, reveal ? s3.tip : '提示：伸长量、并联 k、弹性限度', x + w / 2, y + 215.5, w - 40, {
    color: reveal ? '#1B5E20' : '#90A4AE', fs: 10.6, weight: 900, align: 'center', minFs: 10.0,
  })
}
function drawCleanStep3(ctx, t) {
  const v = step3View(t)
  const s3 = CLEAN_S3[v.idx]
  if (v.idx === 0) {
    drawCleanApparatusBlock(ctx, { n: 1, pointerCm: readingCmFor(K_SINGLE, 'single', 1) })
  } else if (v.idx === 1) {
    const l2 = readingCmFor(K_SINGLE, 'parallel', 2)
    drawCleanApparatusBlock(ctx, { n: 2, pointerCm: l2, parallel: true })
  } else {
    drawCleanGraph(ctx, { x: -314, y: -60, w: 322, h: 242 }, 1, { active: true, panelW: 0, dual: false, title: '③ 单弹簧 F-x 图像', tag: 'k₁ = 25 N/m' })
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
export default function HookeLawScene() {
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
    '▶ 演示：先测原长 l₀ → 挂 1 只钩码看二力平衡',
    '▶ 演示：挂 1→5 只钩码，逐组读数 → F/x 恒定',
    '▶ 演示：单弹簧 vs 双簧并联，两条 F-x 图线',
    '▶ 演示：三个易错说法，逐一辨析',
  ]
  const PRIMARY_RUN = [
    '正在演示：测原长 l₀，挂 1 只钩码看二力平衡…',
    '正在演示：挂 1→5 只钩码，等稳定后读数…',
    '正在演示：描点、连线、斜率三角形对比单/并联…',
    '正在演示：三个易错说法辨析…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const CLEAN_IDLE = [
    '▶ 演示：测 l₀ → 挂 1 只看平衡',
    '▶ 演示：挂 1→5 只，逐组读数',
    '▶ 演示：描点→连线，对比单/并联',
    '▶ 演示：三个易错说法辨析',
  ]
  const CLEAN_RUN = [
    '正在演示：测 l₀、挂 1 只…',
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
  let liveItemsClean
  if (step === 0) {
    const stateTxt = s.t < S0_MARKS[0] ? '不挂钩码 · 测 l₀' : v0.animating ? '挂第 1 只中…' : '1 只 · 静止平衡'
    liveItems = [
      ['当前状态', stateTxt, s.t < S0_MARKS[0] ? COL.blue : COL.orange],
      ['二力平衡', s.t < S0_MARKS[0] + ANIM ? '挂 1 只后看力' : 'F弹 = G = 0.5 N', COL.red],
      ['伸长量 x', s.t < S0_MARKS[0] ? 'x = l − l₀' : `x = ${fmtX(v0.pointerCm - L0_CM)}`, COL.green],
    ]
    liveItemsClean = [
      ['当前状态', s.t < S0_MARKS[0] ? '不挂钩码' : v0.animating ? '挂 1 只中…' : '1 只·平衡', s.t < S0_MARKS[0] ? COL.blue : COL.orange],
      ['二力平衡', s.t < S0_MARKS[0] + ANIM ? '挂 1 只后看力' : 'F弹 = G = 0.5 N', COL.red],
      ['指针读数 l', fmtL(v0.pointerCm), COL.orange],
      ['伸长量 x', s.t < S0_MARKS[0] ? 'x = l − l₀' : fmtX(v0.pointerCm - L0_CM), COL.green],
    ]
  } else if (step === 1) {
    liveItems = [
      ['钩码数 n', `${v1.n} 只${v1.animating ? ' · 伸长中' : ''}`, COL.orange],
      ['弹力 F', fmtF(forceFor(v1.n)), COL.blue],
      ['伸长量 x', fmtX(v1.pointerCm - L0_CM), COL.green],
    ]
    liveItemsClean = [
      ['钩码数 n', `${v1.n} 只${v1.animating ? ' · 伸长中' : ''}`, COL.orange],
      ['弹力 F', fmtF(forceFor(v1.n)), COL.blue],
      ['指针读数 l', fmtL(v1.pointerCm), COL.orange],
      ['伸长量 x', fmtX(v1.pointerCm - L0_CM), COL.green],
    ]
  } else if (step === 2) {
    liveItems = [
      ['图线进度', v2.done ? '单 ✓ · 并 ✓' : v2.p >= 0.5 ? '单 ✓ · 并…' : v2.p >= 0.25 ? '单线…' : v2.p > 0 ? '描点中…' : '待描点', COL.blue],
      ['单弹簧 k₁', v2.p >= 0.41 ? '25.0 N/m' : '—', COL.orange],
      ['并联 k_eff', v2.p >= 0.91 ? '50.0 N/m' : '—', COL.purple],
    ]
    const progress = v2.done ? '两条 ✓' : v2.p >= 0.5 ? '单 ✓ · 并…' : v2.p >= 0.25 ? '单线…' : v2.p > 0 ? '单描点…' : '待描点'
    liveItemsClean = [
      ['图线进度', progress, COL.blue],
      ['斜率三角形', v2.p >= 0.91 ? '单✓ 并✓' : v2.p >= 0.41 ? '单 ✓' : '—', COL.purple],
      ['单弹簧 k₁', v2.p >= 0.41 ? '25.0 N/m' : v2.p >= 0.25 ? '连线…' : v2.p > 0 ? '描点…' : '—', COL.orange],
      ['并联 k_eff', v2.p >= 0.91 ? '50.0 N/m' : v2.p >= 0.75 ? '连线…' : v2.p >= 0.5 ? '描点…' : '—', COL.purple],
    ]
  } else {
    const keys = compact ? ['x = l − l₀ ≠ l', '并 k = k₁ + k₂ 更大', '弹性限度 ≤ 12 cm'] : ['x = l − l₀，不是 l', '并联 k = k₁ + k₂（更大）', '弹性限度内 x ≤ 12 cm']
    liveItems = [
      ['当前误区', ['A · 长度与伸长量', 'B · 并联的 k', 'C · 弹性限度'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? COL.red : COL.orangeLt],
      ['关键', v3.reveal ? keys[v3.idx] : '—', COL.green],
    ]
    liveItemsClean = [
      ['当前误区', ['A·长度与伸长量', 'B·并联的 k', 'C·弹性限度'][v3.idx], COL.blue],
      ['判断', v3.reveal ? '✗ 说法错误' : '🤔 想一想…', v3.reveal ? COL.red : '#90A4AE'],
      ['关键', v3.reveal ? ['x = l − l₀ ≠ l', 'k = k₁ + k₂ 更大', 'x ≤ 12 cm'][v3.idx] : '—', COL.green],
      ['提醒', v3.reveal ? ['伸长量不是长度', '并联更硬·串联软', '超过后图线弯曲'][v3.idx] : '—', COL.purple],
    ]
  }

  const footNote = compact
    ? '口径：l₀ = 7.00 cm · 钩码 0.5 N/只 · 每根 k = 25 / 50 N/m · 并 k_eff = k₁ + k₂ · F = kx'
    : '口径：弹簧竖直悬挂（消除自重影响），不挂钩码时指针读数 l₀ = 7.00 cm；每只钩码 50 g，g = 10 N/kg → 0.5 N/只（静止时二力平衡：F弹 = G）；每根弹簧劲度系数 k = 25 / 50 N/m 两档；单弹簧 k_eff = k，双弹簧并联 k_eff = k₁ + k₂ = 2k（两根弹簧伸长量相同）；n 只钩码：F = 0.5n N、x = F/k_eff、l = l₀ + x；4 种组合最大伸长 10.00 cm < 弹性限度 12 cm；F-x 图带截距最小二乘拟合，斜率 = k_eff。详见 docs/references/hookeLaw/tab2.md。'
  const title = '探究胡克定律'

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
        <NbHookeLawLab key={labKey} />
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14 } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '探究胡克定律' : '⚙️ 探究胡克定律'}</div>
                {!cleanLandscape && <div style={styles.panelSub}>{compact ? '弹簧 · F-x 拟合 · 并联 · 易错' : '竖直弹簧 + 刻度尺 + F-x 拟合 + 双簧并联（增强版）'}</div>}
              </div>
              <span style={{ ...styles.badge, ...(cleanLandscape ? styles.badgeClean : null) }}>{cleanLandscape ? '高一' : '高一 · 增强'}</span>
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

            <div data-live-card="1" style={{ ...styles.liveCard, ...(compact && !cleanLandscape ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean4 : null) }}>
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
  badge: { fontSize: 10, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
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