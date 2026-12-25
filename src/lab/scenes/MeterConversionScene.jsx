import { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { rr, txt, MONO } from './shmRig.js'
import { drawScene, ecLayout, ecGeom, calGeom, dialArt, smooth } from './meterConversionRig.js'
import {
  IG, RG, UG, E_AMP, E_VOLT, RHEO_MAX, A_SET, V_SET,
  RsFor, RfFor, RconvAmp, RconvVolt,
  ampCircuit, voltCircuit, ampPoints, voltPoints, ampRange, rrOfRatio, PASS_PCT,
} from './meterConversionModel.js'

/**
 * MeterConversionScene — 高中「电表改装与校准」
 *
 * Tab1 📊 实验演示（暗场四步，两栏：左演示区 + 右六栏 RichText）
 *   ① 认识表头 G（1 mA / 0.1 V 的量程墙）
 *   ② 改装电流表：并 Rs，量程 ×600、内阻 ÷600
 *   ③ 改装电压表：串 Rf，量程 ×30、内阻 ×30
 *   ④ 校准：滑变限流 + 两只表同读，δ 判合格（滑到 0 Ω 会打表，真会烧）
 * Tab2 🔧 自己动手：1:1 实物校准台（电池组/单刀开关/四柱滑变/两只表 + 记录表 + 偏差图）
 *
 * 物理一律走 meterConversionModel（真解算），不再用线性插值假电流。
 */

const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* ==================== Tab1 时间轴 ==================== */
const DUR = [8.8, 9.6, 9.6, 11.4]
const TL0 = { NEEDLE: [0.6, 2.6], WALL: 4.4 }
const TL1 = { SPLIT0: 1.4, SPLIT1: 3.4, DIAL: 4.2, CONC: 6.4 }
const TL2 = { CHAIN0: 1.4, CHAIN1: 3.4, DIAL: 4.2, CONC: 6.4 }
const TL3 = {
  CLOSE: 0.7, CLOSE1: 0.9, R0: 1.0, R1: 3.0,
  PT: [3.6, 5.0, 6.4, 7.8], JUDGE: 9.4,
}
const TL = { ...TL0, ...TL1, ...TL2, ...TL3 }

const TOP_TITLE = [
  '① 认识表头 G：它只能吃 1 mA / 0.1 V',
  '② 改装电流表：表头并一个小电阻 Rs 分流',
  '③ 改装电压表：表头串一个大电阻 Rf 分压',
  '④ 校准：滑变限流 + 标准表比对，δ 判合格',
]
const STEPS = [{ short: '① 认表头' }, { short: '② 改电流表' }, { short: '③ 改电压表' }, { short: '④ 校准' }]

const AMP0 = ampCircuit({ Ifs: A_SET[0], rr: 4.68 })
const RANGE06 = ampRange(A_SET[0])

const CHIPS = [
  [`Ig = 1.0 mA`, `Rg = ${RG} Ω`, `Ug = ${f3(UG)} V`, '量程墙：再大就烧'],
  [`Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω`, `n = ${(A_SET[0] / IG).toFixed(0)}`, `R内 = ${RconvAmp(A_SET[0]).toFixed(3)} Ω`],
  [`Rf = ${RfFor(3)} Ω`, `n = ${(3 / UG).toFixed(0)}`, `RV = ${RconvVolt(3)} Ω`, '15 V 档 Rf = 14.9 kΩ'],
  [`E = ${f2(E_AMP)} V`, `滑变 0 ~ ${RHEO_MAX} Ω`, `0 Ω 时 ${RANGE06.Imax.toFixed(1)} A`, `|δ| ≤ ${PASS_PCT}% 合格`],
]

const STEP_CANVAS = [
  [
    '表头 G 就是一只小量程电流表：满偏电流 Ig = 1.0 mA，内阻 Rg = 100 Ω',
    `所以它两端最多只能承受 Ug = Ig·Rg = ${f3(UG)} V —— 这是「量程墙」`,
    '量程墙外面的大电流、大电压，它一个也吃不下：超了线圈就烧',
    '改装不是换表头，而是给表头配「帮手电阻」：并一个分流、串一个分压',
  ],
  [
    '改装电流表：在表头两端并一个很小的分流电阻 Rs',
    `n = I/Ig = ${(A_SET[0] / IG).toFixed(0)} 倍（0.6 A 档），Rs = Rg/(n−1) = ${RsFor(A_SET[0]).toFixed(4)} Ω`,
    `I = Ig + Is：表头只走 1 mA，其余 ${f3(A_SET[0] - IG)} A 从 Rs 走`,
    `内阻从 ${RG} Ω 降到 Rs∥Rg = ${RconvAmp(A_SET[0]).toFixed(3)} Ω —— 量程变大、内阻变小`,
  ],
  [
    '改装电压表：把表头和一个很大的分压电阻 Rf 串联',
    `n = U/Ug = ${(3 / UG).toFixed(0)} 倍（3 V 档），Rf = U/Ig − Rg = ${RfFor(3)} Ω`,
    `U 分两段：表头只分到 ${f3(UG)} V，其余 ${f3(3 - UG)} V 压在 Rf 上`,
    `内阻变成 Rg + Rf = ${RconvVolt(3)} Ω —— 量程变大、内阻也变大`,
  ],
  [
    '校准：改装表与标准表串在同一回路，滑变限流，让电流从最小往满偏走',
    `标准表读数是「真值」，改装表读数是「被检值」，δ = (I′ − I)/I × 100%`,
    `本台 0.6 A 档可达 ${RANGE06.Imin.toFixed(3)} ~ ${RANGE06.Imax.toFixed(2)} A：滑片拧到 0 Ω 会打表，必须先置最大阻值`,
    `取 25/50/75/100% 满偏四个点，|δ| ≤ ${PASS_PCT}% 判合格`,
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '弄清**表头改装**的两条路（并分流 / 串分压），会用**标准表比对**校准改装表并按**偏差 δ** 判合格。',
  principle: [
    '**① 表头**：Ig = 1.0 mA、Rg = 100 Ω ⇒ Ug = Ig·Rg = 0.100 V。它只能测这么小的电流和电压。',
    '**② 改装电流表**：并 `Rs`，让大部分电流从 Rs 走 ⇒ `Rs = Rg/(n−1)`，`n = I/Ig`；`I = Ig + Is`。改装后内阻 `R内 = Rs∥Rg = Rg/n`（变小）。',
    '**③ 改装电压表**：串 `Rf`，让大部分电压落在 Rf 上 ⇒ `Rf = U/Ig − Rg`，`n = U/Ug`；`U = Ug + U_Rf`。改装后内阻 `RV = Rg + Rf = U/Ig`（变大）。',
    '**④ 校准**：改装表与标准表**串在同一回路**（电压表则并），同一被测量同时读数；`δ = (读数 − 真值)/真值 × 100%`，`|δ| ≤ 2.5%` 判合格。',
    '**⑤ 为什么必须校准**：Rs / Rf 是绕制出来的，实际值与标称值总有偏差；Rs 偏大 → 分流变弱 → 读数偏大；Rf 偏大 → 分压过多 → 读数偏小。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（演示）**：电池组 ${f2(E_AMP)} V（r = 0.1 Ω）、单刀开关、滑动变阻器 ${RHEO_MAX} Ω（限流，一上一下）、改装表（0.6 A 档，Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω）、标准电流表（真值）。`,
    '**② Tab2（自己动手）**：电池组 3 V / 学生电源 6 V、单刀开关、滑动变阻器 20 Ω（四柱 A/B/C/D）、改装电流表 / 改装电压表、标准电流表 / 标准电压表、分流电阻 Rs、分压电阻 Rf。',
    '**③ 口径**：表头 Ig = 1.0 mA、Rg = 100 Ω；标准表内阻 0.05 Ω，视为真值；电流表台 3 V 电池组，电压表台 6 V 学生电源（3 V 档要校到满偏，电源必须高于 3 V）。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：表头指针从 0 走到满偏 1.0 mA。',
      `看清三个数：**Ig = 1.0 mA**、**Rg = ${RG} Ω**、**Ug = ${f3(UG)} V** —— 全课的推算都从这三个数出发。`,
      '记住「量程墙」：再大的电流/电压进来，表头就烧了，所以必须改装。',
    ],
    [
      '点「▶ 演示」：表头两端并上分流电阻 **Rs**，总电流 I 分成 Ig 与 Is 两支。',
      `0.6 A 档：**n = 600**、**Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω**、表头只走 1 mA，其余 0.599 A 走 Rs。`,
      `表盘刻度改成 0 ~ 0.6 A，内阻变成 **${RconvAmp(A_SET[0]).toFixed(3)} Ω**（原 100 Ω）—— 量程变大、内阻变小。`,
    ],
    [
      '点「▶ 演示」：表头串上分压电阻 **Rf**，是「串联」不是并联（并了会短路表头）。',
      `3 V 档：**n = 30**、**Rf = ${RfFor(3)} Ω**、表头只分到 0.100 V，其余 2.900 V 压在 Rf 上。`,
      `表盘刻度改成 0 ~ 3 V，内阻变成 **${RconvVolt(3)} Ω** —— 量程变大、内阻也变大。`,
    ],
    [
      '点「▶ 演示」：滑片从最大阻值处开始，慢慢减小，让电流从 0.15 A 走到 0.6 A。',
      `看两侧读数：标准表 I 与改装表 I′ 同时读，**δ = (I′ − I)/I × 100%**。`,
      `取 25/50/75/100% 满偏四点，**|δ| ≤ ${PASS_PCT}%** 判合格；滑片拧到 0 Ω 时电流约 ${RANGE06.Imax.toFixed(1)} A，表会打表烧掉。`,
    ],
  ],
  notes: [
    [
      '表头是**电流表**，必须**串联**接入被测支路；不能直接并在电源两端。',
      'Ig、Rg 是表头的固有参数，改装前后**不变**；变的只是「外面加的那个电阻」。',
      '改装电流表用**并联**（分流），改装电压表用**串联**（分压），别记反。',
    ],
    [
      'Rs 必须**远小于** Rg（0.6 A 档只有 0.167 Ω），所以要用粗而短的电阻丝绕制。',
      'Rs 偏大 → 分流变弱 → 表头电流偏大 → 读数**偏大**；偏小则相反。',
      '量程越大，Rs 越小（3 A 档 Rs ≈ 0.033 Ω），内阻也越小。',
    ],
    [
      'Rf 必须**远大于** Rg（3 V 档 2900 Ω），且要能承受大电压、功率足够。',
      'Rf 偏大 → 分压过多 → 表头电压偏小 → 读数**偏小**；偏小则相反。',
      '15 V 档 Rf = 15/1 mA − 100 Ω = **14.9 kΩ**，需要 15 V 电源才能校到满偏。',
    ],
    [
      '**先置最大阻值再合闸**：本台 0 Ω 时电流约 9.5 A，0.6 A 表一合闸就烧。',
      '校准要**同时读两只表**，读数才有可比性；不能先读一只、过一会再读另一只。',
      '差值不是误差：δ 要除以真值；|δ| ≤ 2.5% 合格，超过就是超差，回头查 Rs 实际值。',
    ],
  ],
  conclusion: [
    `表头 G：**Ig = 1.0 mA、Rg = ${RG} Ω、Ug = ${f3(UG)} V** —— 这是一切改装的起点，也是「量程墙」。`,
    `改装电流表：并 **Rs = Rg/(n−1)**；0.6 A 档 Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω，量程 ×600，内阻 ${RconvAmp(A_SET[0]).toFixed(3)} Ω（变小）。`,
    `改装电压表：串 **Rf = U/Ig − Rg**；3 V 档 Rf = ${RfFor(3)} Ω，量程 ×30，内阻 ${RconvVolt(3)} Ω（变大）。`,
    `校准：同一回路两只表同读，**δ = (读数 − 真值)/真值 × 100%**，|δ| ≤ ${PASS_PCT}% 合格；Rs 偏大 → 读数偏大，Rf 偏大 → 读数偏小。`,
  ],
  primaryIdle: ['▶ 演示：认识表头 G', '▶ 演示：改装电流表', '▶ 演示：改装电压表', '▶ 演示：校准与判合格'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：表头 Ig = 1.0 mA、Rg = ${RG} Ω（Ug = ${f3(UG)} V）；电流表台 E = ${f2(E_AMP)} V、滑变 ${RHEO_MAX} Ω（限流，一上一下）；0.6 A 档 Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω、R内 = ${RconvAmp(A_SET[0]).toFixed(3)} Ω；3 V 档 Rf = ${RfFor(3)} Ω、RV = ${RconvVolt(3)} Ω。校准点取 25/50/75/100% 满偏，|δ| ≤ ${PASS_PCT}% 判合格。`
const FOOT_COMPACT = `Ig 1.0 mA、Rg ${RG} Ω；Rs 0.167 Ω（0.6 A 档）、Rf 2900 Ω（3 V 档）；δ = (读数−真值)/真值，|δ| ≤ ${PASS_PCT}% 合格。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十一章 电学实验 · 电表改装与校准'

const HINT_FULL = '「校准电流表」：点量程（0.6 A / 3 A）→ 合闸 → 拖滑片从最大阻值处慢慢减小，看两只表读数 → 点「记录一点」；至少 4 点（25/50/75/100% 满偏），点「一键五点」可自动取点。右上记录表出现 δ，|δ| ≤ 2.5% 判合格。「校准电压表」：滑变自动接成分压器（三端），两只电压表并联在红/黑轨之间，同样取点。想体验「超差」：把「Rs / Rf 实际值偏差」滑块拖到 ±10%，δ 会明显超出 2.5%。⚠ 滑片拧到 0 Ω 时电流约 9.5 A，会打表——这就是真实实验里必须先置最大阻值的原因。'
const HINT_COMPACT = '合闸 → 拖滑片（阻值往小）→ 记录一点；「一键五点」自动取 4 点；|δ| ≤ 2.5% 合格；偏差滑块拖到 ±10% 看超差'

/* ==================== 音效 ==================== */
let _ac = null
function ding(kind = 'ok') {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    if (!_ac) _ac = new AC()
    const ac = _ac
    if (ac.state === 'suspended') ac.resume()
    const t0 = ac.currentTime
    const mk = (f, d, g, delay = 0) => {
      const o = ac.createOscillator(); const gn = ac.createGain()
      o.type = 'sine'; o.frequency.value = f
      gn.gain.setValueAtTime(0, t0 + delay)
      gn.gain.linearRampToValueAtTime(g, t0 + delay + 0.012)
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + delay + d)
      o.connect(gn); gn.connect(ac.destination)
      o.start(t0 + delay); o.stop(t0 + delay + d + 0.02)
    }
    if (kind === 'ok') mk(1568, 0.12, 0.06)
    else mk(2093, 0.14, 0.05)
  } catch { /* 忽略音频错误 */ }
}

/* ==================== Tab1 状态机 ==================== */
function stateOf(step, t, user) {
  const leverOn = step === 3
    ? (user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL3.CLOSE) / (TL3.CLOSE1 - TL3.CLOSE)))
    : 1
  const on = leverOn >= 0.999
  /* 指针：① 0→1；②③ 4.2 s 后转到满偏；④ 由真实回路算 */
  let dial = 0
  if (step === 0) dial = smooth((t - TL0.NEEDLE[0]) / (TL0.NEEDLE[1] - TL0.NEEDLE[0]))
  else if (step === 1 || step === 2) dial = smooth((t - TL1.DIAL) / 0.9)
  let r = 1
  if (step === 3) {
    r = user.r !== null ? clamp01(user.r)
      : t <= TL3.R0 ? 1 : t >= TL3.R1 ? 0.235 : 1 + (0.235 - 1) * smooth((t - TL3.R0) / (TL3.R1 - TL3.R0))
  }
  const rr = rrOfRatio(r)
  const c = step === 3 ? ampCircuit({ Ifs: A_SET[0], rr, closed: on }) : AMP0
  if (step === 3) dial = clamp01(c.frac)
  const pills = step === 0
    ? [['表头 = 小量程电流表', '#7DD3FC'], ['只能测 1 mA / 0.1 V', '#FFD54F'], ['改装 = 配帮手电阻', '#A5D6A7']]
    : step === 1
      ? [['并联分流 Rs', '#FFD54F'], ['I = Ig + Is', '#7DD3FC'], ['表头只走 1 mA', '#A5D6A7'], ['内阻 100 → 0.167 Ω', '#FF8A80']]
      : step === 2
        ? [['串联分压 Rf', '#FFD54F'], ['U = Ug + U_Rf', '#7DD3FC'], ['表头只分 0.1 V', '#A5D6A7'], ['内阻 100 → 3000 Ω', '#FFD54F']]
        : [['标准表 = 真值', '#A5D6A7'], ['δ = (读数−真值)/真值', '#FFD54F'], [`|δ| ≤ ${PASS_PCT}% 合格`, '#7DD3FC']]
  return {
    lever: leverOn, on, r, rr, c, dial, pills,
    flow: 0, clock: 0, hlIdx: -1,
    manual: user.sw !== null || user.r !== null,
  }
}

/* ==================== Tab2 台面几何 ==================== */
function benchGeom(W, H, compact) {
  const k = Math.max(0.52, Math.min(W / 1000, H / 560))
  const padT = 48 * k
  const padB = 96 * k
  const panelW = compact ? 0 : Math.min(268 * k, W * 0.30)
  const stageW = W - panelW - 16 * k
  return {
    k, W, H, compact, panelW,
    stage: { x: 8 * k, y: padT, w: stageW, h: H - padT - padB },
    panel: panelW ? { x: W - panelW - 8 * k, y: padT, w: panelW, h: H - padT - padB } : null,
    ctrlY: H - padB + 6 * k,
    eps: { x: 10 * k, y: H - padB + 18 * k, w: Math.min(240 * k, stageW * 0.55) },
  }
}

/* ==================== Tab2 画法（1:1 实物） ==================== */
function drawBatteryPack(ctx, x, y, w, closed, k) {
  /* 两节 1.5 V 圆柱电池并排 + 电池盒 */
  const bh = 26 * k
  const bw = Math.min(w, 62 * k)
  rr(ctx, x - bw / 2 - 4 * k, y - bh / 2 - 5 * k, bw + 8 * k, bh + 10 * k, 4 * k)
  ctx.fillStyle = '#263238'; ctx.fill()
  for (let i = 0; i < 2; i++) {
    const bx = x - bw / 2 + (i + 0.5) * (bw / 2)
    const g = ctx.createLinearGradient(0, y - bh / 2, 0, y + bh / 2)
    g.addColorStop(0, '#F5F5F5'); g.addColorStop(0.45, '#DCDCDC'); g.addColorStop(1, '#9E9E9E')
    rr(ctx, bx - bw * 0.19, y - bh / 2, bw * 0.38, bh, 3 * k)
    ctx.fillStyle = g; ctx.fill()
    ctx.fillStyle = '#1565C0'
    rr(ctx, bx - bw * 0.19, y - bh / 2 + bh * 0.18, bw * 0.38, bh * 0.28, 1.5 * k)
    ctx.fill()
    ctx.fillStyle = '#B0BEC5'
    rr(ctx, bx - 2 * k, y - bh / 2 - 2.4 * k, 4 * k, 2.6 * k, 1 * k)
    ctx.fill()
  }
  txt(ctx, closed ? '电池组 3 V' : '断路', x, y + bh / 2 + 12 * k, { color: closed ? '#37474F' : '#C62828', fs: 8.6 * k, weight: 900, align: 'center' })
}

function drawKnifeSwitch(ctx, x, y, w, closed, k) {
  const bw = Math.min(w, 46 * k)
  rr(ctx, x - bw / 2, y - 7 * k, bw, 14 * k, 2 * k)
  ctx.fillStyle = '#8D6E63'; ctx.fill()
  ctx.strokeStyle = '#5D4037'; ctx.lineWidth = 0.8 * k; ctx.stroke()
  /* 两柱 */
  for (const dx of [-bw * 0.30, bw * 0.30]) {
    ctx.fillStyle = '#455A64'
    ctx.beginPath(); ctx.arc(x + dx, y, 3.2 * k, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#CFD8DC'
    ctx.beginPath(); ctx.arc(x + dx, y - 1 * k, 1.6 * k, 0, Math.PI * 2); ctx.fill()
  }
  /* 刀片 */
  ctx.save()
  ctx.translate(x - bw * 0.30, y - 2 * k)
  ctx.rotate(closed ? 0 : -0.42)
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, 0, -1.6 * k, bw * 0.62, 3.2 * k, 1.4 * k)
  ctx.fill()
  ctx.fillStyle = '#90A4AE'
  ctx.beginPath(); ctx.arc(bw * 0.62, 0.2 * k, 2.2 * k, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, closed ? '开关（闭合）' : '开关（断开）', x, y + 15 * k, { color: closed ? '#2E7D32' : '#C62828', fs: 8.2 * k, weight: 800, align: 'center' })
}

/**
 * 四柱滑动变阻器（实物画法）：A 下左（金）、B 下右（灰空置）、C 上左（灰空置）、D 上右（金）
 * mode: 'limit' 一上一下（A + D）；'divider' 分压（A、B、滑片）
 */
function drawRheo4(ctx, g, st, k) {
  const { cx, yBody, bodyW, bodyH, rodY, sliderX } = g
  const mode = st.mode
  /* 瓷筒 */
  const grd = ctx.createLinearGradient(0, yBody, 0, yBody + bodyH)
  grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(0.5, '#F3EFE8'); grd.addColorStop(1, '#C9BEB2')
  rr(ctx, cx - bodyW / 2, yBody, bodyW, bodyH, bodyH * 0.42)
  ctx.fillStyle = grd; ctx.fill()
  ctx.strokeStyle = '#B9AEA2'; ctx.lineWidth = 0.9 * k; ctx.stroke()
  /* 密绕电阻丝 */
  ctx.save()
  rr(ctx, cx - bodyW / 2, yBody, bodyW, bodyH, bodyH * 0.42); ctx.clip()
  const n = Math.max(20, Math.round(bodyW / (2.6 * k)))
  for (let i = 0; i < n; i++) {
    const px = cx - bodyW / 2 + 2 * k + (i * (bodyW - 4 * k)) / n
    ctx.strokeStyle = i % 2 ? 'rgba(88,72,58,0.60)' : 'rgba(150,128,104,0.52)'
    ctx.lineWidth = 0.9 * k
    ctx.beginPath(); ctx.moveTo(px, yBody - 3 * k); ctx.lineTo(px, yBody + bodyH + 3 * k); ctx.stroke()
  }
  ctx.restore()
  /* 有效段（A→P）染色 */
  if (st.on) {
    ctx.save()
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#FF8A00'
    rr(ctx, cx - bodyW / 2, yBody, Math.max(2 * k, sliderX - (cx - bodyW / 2)), bodyH, bodyH * 0.42)
    ctx.fill()
    ctx.restore()
  }
  /* 端环 */
  for (const dx of [-bodyW / 2, bodyW / 2]) {
    ctx.fillStyle = '#C79A4B'
    rr(ctx, cx + dx - 3 * k, yBody - 1 * k, 6 * k, bodyH + 2 * k, 1.6 * k); ctx.fill()
  }
  /* 金属杆 */
  ctx.fillStyle = '#B8C2C9'
  rr(ctx, cx - bodyW / 2 - 7 * k, rodY, bodyW + 14 * k, Math.max(3 * k, 4.4 * k), 2 * k); ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,0.72)'
  rr(ctx, cx - bodyW / 2 - 5 * k, rodY + 1 * k, bodyW + 10 * k, 1.2 * k, 1 * k); ctx.fill()
  /* 支架 */
  for (const dx of [-bodyW * 0.40, bodyW * 0.40]) {
    ctx.fillStyle = '#7E8B94'
    rr(ctx, cx + dx - 4 * k, yBody + bodyH - 2 * k, 8 * k, 8 * k, 1.5 * k); ctx.fill()
  }
  /* 四柱：下 A/B（瓷筒两端下方）、上 C/D（杆两端） */
  const posts = {
    A: { x: cx - bodyW / 2, y: yBody + bodyH + 12 * k, gold: true },
    B: { x: cx + bodyW / 2, y: yBody + bodyH + 12 * k, gold: mode === 'volt' },
    C: { x: cx - bodyW / 2 - 5 * k, y: rodY - 10 * k, gold: false },
    D: { x: cx + bodyW / 2 + 5 * k, y: rodY - 10 * k, gold: mode !== 'volt' },
  }
  for (const [name, p] of Object.entries(posts)) {
    ctx.save()
    ctx.strokeStyle = p.gold ? '#B8860B' : '#90A4AE'
    ctx.lineWidth = 1.4 * k
    ctx.beginPath(); ctx.moveTo(p.x, p.y + (name === 'A' || name === 'B' ? -11 * k : 9 * k)); ctx.lineTo(p.x, p.y); ctx.stroke()
    ctx.fillStyle = p.gold ? '#D4A017' : '#CFD8DC'
    ctx.beginPath(); ctx.arc(p.x, p.y, 3.4 * k, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = p.gold ? '#8D6708' : '#90A4AE'; ctx.lineWidth = 0.9 * k; ctx.stroke()
    ctx.restore()
    txt(ctx, name, p.x + (name === 'C' ? -6 * k : name === 'D' ? 6 * k : 0), p.y + 9.5 * k, {
      color: p.gold ? '#8D6708' : '#78909C', fs: 7.4 * k, weight: 900, align: 'center',
    })
  }
  /* 滑片（卡在杆上，触片压丝） */
  ctx.save()
  ctx.fillStyle = '#EF6C00'; ctx.strokeStyle = '#B34700'; ctx.lineWidth = 1.2 * k
  rr(ctx, sliderX - 7 * k, rodY - 9 * k, 14 * k, 15 * k, 3 * k)
  ctx.fill(); ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.5)'
  rr(ctx, sliderX - 5 * k, rodY - 8 * k, 10 * k, 2 * k, 1 * k); ctx.fill()
  /* 触片压到电阻丝上 */
  ctx.strokeStyle = '#B34700'; ctx.lineWidth = 1.6 * k
  ctx.beginPath(); ctx.moveTo(sliderX, rodY + 5 * k); ctx.lineTo(sliderX, yBody + 2 * k); ctx.stroke()
  ctx.fillStyle = '#FFB74D'
  rr(ctx, sliderX - 3 * k, yBody - 2.4 * k, 6 * k, 3.4 * k, 1.2 * k); ctx.fill()
  /* P 旋钮 */
  ctx.fillStyle = '#F57C00'
  ctx.beginPath(); ctx.arc(sliderX, rodY - 13 * k, 3.6 * k, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, 'P', sliderX, rodY - 26 * k, { color: '#EF6C00', fs: 7.6 * k, weight: 900, align: 'center' })
  return posts
}

function drawMeterBox(ctx, x, y, R, o) {
  /* 表壳 + 盘面 + 接线柱 */
  const { letter, unit, frac, ticks, rangeText, sub, accent = '#B3261E', over } = o
  rr(ctx, x - R * 1.16, y - R * 1.02, R * 2.32, R * 1.94, R * 0.18)
  ctx.fillStyle = accent; ctx.fill()
  ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 1.2; ctx.stroke()
  rr(ctx, x - R * 1.02, y - R * 0.90, R * 2.04, R * 1.62, R * 0.14)
  ctx.fillStyle = '#231F20'; ctx.fill()
  dialArt(ctx, { x, y: y - R * 0.02, R: R * 0.86, letter, unit, frac, ticks, theme: 'bright', over, sub: '' })
  /* 面板下沿的接线柱 */
  const ty = y + R * 0.86
  ctx.fillStyle = '#1B1B1B'
  ctx.beginPath(); ctx.arc(x - R * 0.62, ty, R * 0.15, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#B3261E'
  ctx.beginPath(); ctx.arc(x + R * 0.62, ty, R * 0.15, 0, Math.PI * 2); ctx.fill()
  if (rangeText) txt(ctx, rangeText, x, ty + R * 0.30, { color: '#ECEFF1', fs: Math.max(6.4, R * 0.15), weight: 800, align: 'center' })
  if (sub) txt(ctx, sub, x, y - R * 1.16, { color: '#455A64', fs: Math.max(6.6, R * 0.155), weight: 900, align: 'center' })
}

/* 记录表 + 偏差图（桌面右侧 / 手机底部条） */
function drawRecord(ctx, B, st, rows) {
  const P = B.panel
  const k = B.k
  if (!P) return
  rr(ctx, P.x, P.y, P.w, P.h, 10 * k)
  ctx.fillStyle = 'rgba(255,255,255,0.94)'; ctx.fill()
  ctx.strokeStyle = '#CFDDD2'; ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, '📋 校准记录', P.x + 10 * k, P.y + 16 * k, { color: '#37474F', fs: 10 * k, weight: 900 })
  txt(ctx, st.mode === 'amp' ? `改装 ${A_SET[st.idx]} A · Rs 偏差 ${st.epsA > 0 ? '+' : ''}${st.epsA}%` : `改装 ${V_SET[st.idx]} V · Rf 偏差 ${st.epsF > 0 ? '+' : ''}${st.epsF}%`,
    P.x + 10 * k, P.y + 29 * k, { color: '#78909C', fs: 7.6 * k, weight: 700 })
  const y0 = P.y + 42 * k
  const cols = [0.10, 0.44, 0.72]
  const head = ['标准', '改装', 'δ']
  head.forEach((h, i) => txt(ctx, h, P.x + cols[i] * P.w, y0, { color: '#546E7A', fs: 7.8 * k, weight: 900 }))
  ctx.save(); ctx.strokeStyle = '#E0E7EC'; ctx.lineWidth = 1
  ctx.beginPath(); ctx.moveTo(P.x + 8 * k, y0 + 6 * k); ctx.lineTo(P.x + P.w - 8 * k, y0 + 6 * k); ctx.stroke(); ctx.restore()
  if (!rows.length) {
    txt(ctx, '先合闸，再拖滑片取读数', P.x + 10 * k, y0 + 22 * k, { color: '#B0BEC5', fs: 8 * k, weight: 700 })
  }
  rows.slice(-6).forEach((r, i) => {
    const ry = y0 + (18 + i * 14) * k
    const c = Math.abs(r.err) <= PASS_PCT ? '#2E7D32' : '#C62828'
    txt(ctx, r.std.toFixed(st.mode === 'amp' ? 3 : 2), P.x + cols[0] * P.w, ry, { color: '#37474F', fs: 8 * k, weight: 800, font: MONO })
    txt(ctx, r.read.toFixed(st.mode === 'amp' ? 3 : 2), P.x + cols[1] * P.w, ry, { color: '#37474F', fs: 8 * k, weight: 800, font: MONO })
    txt(ctx, `${r.err >= 0 ? '+' : ''}${r.err.toFixed(1)}%`, P.x + cols[2] * P.w, ry, { color: c, fs: 8 * k, weight: 900, font: MONO })
  })
  /* 偏差图 */
  const gy = P.y + P.h * 0.52
  const gh = P.h * 0.42
  const gx0 = P.x + 14 * k
  const gx1 = P.x + P.w - 12 * k
  txt(ctx, '偏差 δ（%）', gx0, gy - 8 * k, { color: '#546E7A', fs: 7.8 * k, weight: 900 })
  const EM = 5
  const yOf = (e) => gy + gh / 2 - (Math.max(-EM, Math.min(EM, e)) / EM) * (gh / 2)
  ctx.save()
  ctx.strokeStyle = 'rgba(46,125,50,0.22)'; ctx.fillStyle = 'rgba(46,125,50,0.10)'
  ctx.fillRect(gx0, yOf(PASS_PCT), gx1 - gx0, yOf(-PASS_PCT) - yOf(PASS_PCT))
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 1
  ;[5, 2.5, 0, -2.5, -5].forEach((e) => {
    ctx.beginPath(); ctx.moveTo(gx0, yOf(e)); ctx.lineTo(gx1, yOf(e)); ctx.stroke()
  })
  ctx.restore()
  ;[5, 0, -5].forEach((e) => txt(ctx, `${e > 0 ? '+' : ''}${e}`, gx0 - 4 * k, yOf(e), { color: '#90A4AE', fs: 6.8 * k, weight: 800, align: 'right' }))
  rows.slice(-9).forEach((r, i) => {
    const gx = gx0 + 6 * k + i * ((gx1 - gx0 - 12 * k) / 8)
    ctx.save()
    ctx.fillStyle = Math.abs(r.err) <= PASS_PCT ? '#2E7D32' : '#C62828'
    ctx.beginPath(); ctx.arc(gx, yOf(r.err), 2.8 * k, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  })
  const judge = rows.length ? (rows.every((r) => Math.abs(r.err) <= PASS_PCT) ? '合格' : '超差') : '未校准'
  rr(ctx, P.x + 10 * k, P.y + P.h - 26 * k, P.w - 20 * k, 18 * k, 9 * k)
  ctx.fillStyle = rows.length && judge === '合格' ? 'rgba(46,125,50,0.14)' : rows.length ? 'rgba(198,40,40,0.12)' : 'rgba(0,0,0,0.05)'
  ctx.fill()
  txt(ctx, `${judge}${rows.length ? ` · ${rows.length} 点 · 最大 |δ| ${Math.max(...rows.map((r) => Math.abs(r.err))).toFixed(1)}%` : ''}`,
    P.x + P.w / 2, P.y + P.h - 14 * k, {
      color: rows.length ? (judge === '合格' ? '#2E7D32' : '#C62828') : '#90A4AE', fs: 8.2 * k, weight: 900, align: 'center',
    })
}

/* ==================== 组件 ==================== */
export default function MeterConversionScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, sw: null, r: null })
  /* Tab2 状态 */
  const T2 = useRef({ mode: 'amp', idx: 0, ratio: 0.92, closed: false, epsA: 2, epsF: 2, rows: [] })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const dragRef = useRef(false)
  const lastKey = useRef('')
  const hitsRef = useRef([])
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

  /* ---------- Tab1 主循环 ---------- */
  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    let last = performance.now()
    const loop = (now) => {
      const s = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      s.clock += dt
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const ui = stateOf(s.step, s.t, s)
      if (ui.on) s.flow += dt * (18 + 60 * Math.min(6, ui.c.I || 0))
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = ecLayout(w, h)
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t, { ...ui, flow: s.flow, clock: s.clock }, {
            clock: s.clock, TL, title: TOP_TITLE[s.step], chips: CHIPS[s.step],
            captions: STEP_CANVAS[s.step], captionDur: DUR[s.step],
          })
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) { s.dinged = true; ding('ok') }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) { lastKey.current = key; flushSync(bump) }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ---------- Tab2 主循环 ---------- */
  useEffect(() => {
    if (tab !== 2) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const loop = () => {
      const st = T2.current
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        ctx.save()
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        ctx.clearRect(0, 0, cw, ch)
        try {
          drawBench(ctx, w, h, st)
        } catch (err) {
          ctx.fillStyle = '#C62828'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), 12, 24)
        }
        ctx.restore()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ---------- Tab2 绘制 ---------- */
  function drawBench(ctx, W, H, st) {
    const B = benchGeom(W, H, compact)
    const k = B.k
    const hits = []
    hitsRef.current = hits
    const Ifs = st.mode === 'amp' ? A_SET[st.idx] : V_SET[st.idx]
    const c = st.mode === 'amp'
      ? ampCircuit({ Ifs, rr: rrOfRatio(st.ratio), epsPct: st.epsA, closed: st.closed })
      : voltCircuit({ Ufs: Ifs, rr: rrOfRatio(st.ratio), epsPct: st.epsF, closed: st.closed })

    /* 底板 */
    rr(ctx, B.stage.x, B.stage.y, B.stage.w, B.stage.h, 12 * k)
    ctx.fillStyle = '#F4F8F5'; ctx.fill()
    ctx.strokeStyle = '#D9E5DC'; ctx.lineWidth = 1; ctx.stroke()

    /* 顶部：模式 + 量程 */
    const y0 = B.stage.y + 14 * k
    let px = B.stage.x + 12 * k
    const pillH = 22 * k
    ;[['amp', '校准电流表'], ['volt', '校准电压表']].forEach(([id, label], i) => {
      const w2 = 82 * k
      const on = st.mode === id
      rr(ctx, px, y0, w2, pillH, pillH / 2)
      ctx.fillStyle = on ? (i === 0 ? '#15803D' : '#1565C0') : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? 'transparent' : '#CFDDD2'; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, label, px + w2 / 2, y0 + pillH / 2 + 1, { color: on ? '#fff' : '#4B6270', fs: 8.4 * k, weight: 900, align: 'center' })
      hits.push({ type: 'mode', id, x: px, y: y0, w: w2, h: pillH })
      px += w2 + 8 * k
    })
    txt(ctx, '量程', px + 2 * k, y0 + pillH / 2, { color: '#6B7A83', fs: 7.8 * k, weight: 800 })
    px += 30 * k
    const set = st.mode === 'amp' ? A_SET : V_SET
    const unit = st.mode === 'amp' ? 'A' : 'V'
    set.forEach((v, i) => {
      const w2 = 40 * k
      const on = st.idx === i
      rr(ctx, px, y0 + 2 * k, w2, pillH - 4 * k, 7 * k)
      ctx.fillStyle = on ? '#334155' : '#FFFFFF'; ctx.fill()
      ctx.strokeStyle = on ? '#1F2937' : '#D2DDE4'; ctx.lineWidth = 1; ctx.stroke()
      txt(ctx, `${v}${unit}`, px + w2 / 2, y0 + pillH / 2 + 1, { color: on ? '#fff' : '#556876', fs: 8 * k, weight: 900, align: 'center' })
      hits.push({ type: 'range', i, x: px, y: y0, w: w2, h: pillH })
      px += w2 + 6 * k
    })
    /* 通电状态提示 */
    const overTxt = st.closed ? (c.over ? '⚠ 超量程' : '通电中') : '断路'
    txt(ctx, overTxt, B.stage.x + B.stage.w - 10 * k, y0 + pillH / 2, {
      color: !st.closed ? '#90A4AE' : c.over ? '#C62828' : '#2E7D32', fs: 8.4 * k, weight: 900, align: 'right',
    })

    /* 台面：上排滑变、下排电池 / 开关 / 两只表 */
    const zx = B.stage.x + 12 * k
    const zw = B.stage.w - 24 * k
    const xL = zx + 8 * k
    const xR = zx + zw - 8 * k
    const cy = B.stage.y + B.stage.h * 0.68
    const yT = B.stage.y + 54 * k
    const bodyW = Math.min(200 * k, (xR - xL) * 0.44)
    const bodyH = Math.max(12 * k, 15 * k)
    const rheoCx = (xL + xR) / 2
    const yBody = yT + 26 * k
    const rodY = yBody - 15 * k
    const sliderX = rheoCx - bodyW * 0.42 + clamp01(st.ratio) * bodyW * 0.84
    const g = { cx: rheoCx, yBody, bodyW, bodyH, rodY, sliderX }

    /* 下排器件位置 */
    const batX = xL + 54 * k
    const swX = xL + 148 * k
    const convX = xR - 170 * k
    const stdX = xR - 72 * k
    const R = Math.min(34 * k, B.stage.h * 0.15)
    const my = cy - R * 0.86              /* 表的下沿接线柱正好落在 cy 上 */

    /* 导线 */
    const wOn = st.closed ? (c.over ? '#EF5350' : '#E53935') : '#B77A72'
    const railP = cy + 22 * k            /* 红轨：滑片 + 两只表的「+」 */
    const railA = cy + 42 * k            /* 黑轨：A（线圈左端）+ 两只表的「−」 */
    const railS = cy + 62 * k            /* 黑：电源 − 与 B（线圈右端） */
    const pConvL = convX - R * 0.62
    const pConvR = convX + R * 0.62
    const pStdL = stdX - R * 0.62
    const pStdR = stdX + R * 0.62
    const yA = yBody + bodyH + 12 * k
    ctx.save()
    ctx.strokeStyle = wOn; ctx.lineWidth = 2.6 * k; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
    ctx.beginPath()
    if (st.mode === 'amp') {
      /* 电池 + → 开关 → 改装表 − → 改装表 + → 标准表 − → 标准表 + → 右侧上升 → D 柱 */
      ctx.moveTo(batX + 30 * k, cy); ctx.lineTo(swX - 24 * k, cy)
      ctx.moveTo(swX + 24 * k, cy); ctx.lineTo(pConvL, cy)
      ctx.moveTo(pConvR, cy); ctx.lineTo(pStdL, cy)
      ctx.moveTo(pStdR, cy); ctx.lineTo(xR, cy); ctx.lineTo(xR, rodY - 10 * k)
      ctx.lineTo(rheoCx + bodyW / 2 + 5 * k, rodY - 10 * k)
      /* A 柱（下左）→ 折左下 → 电池 − */
      ctx.moveTo(rheoCx - bodyW / 2, yA)
      ctx.lineTo(xL + 16 * k, yA)
      ctx.lineTo(xL + 16 * k, cy)
      ctx.lineTo(batX - 30 * k, cy)
    } else {
      /* 分压器（教材接法）：电源跨接 A—B 两端；负载（两只表）跨接 A—滑片 P。
         黑轨 = A 与两表的「−」；红轨 = 滑片 P 与两表的「+」；B 只回电源 −。 */
      const ax = rheoCx - bodyW / 2
      const bx = rheoCx + bodyW / 2
      const jx = ax - 14 * k
      const g0 = 7 * k
      /* 横轨：遇到别的竖导线时留缺口（交叉不相连的标准画法） */
      const hRail = (y, x0, x1, cuts) => {
        let xs = x0
        for (const cx2 of cuts.filter((v) => v > x0 + g0 && v < x1 - g0).sort((a, b) => a - b)) {
          ctx.moveTo(xs, y); ctx.lineTo(cx2 - g0, y); xs = cx2 + g0
        }
        ctx.moveTo(xs, y); ctx.lineTo(x1, y)
      }
      ctx.strokeStyle = st.closed ? (c.over ? '#8D1F1A' : '#37474F') : '#8D6E63'
      ctx.beginPath()
      ctx.moveTo(batX - 30 * k, cy); ctx.lineTo(batX - 30 * k, railS); ctx.lineTo(bx, railS); ctx.lineTo(bx, yA)
      ctx.moveTo(pConvL, cy); ctx.lineTo(pConvL, railA)
      ctx.moveTo(pStdL, cy); ctx.lineTo(pStdL, railA)
      hRail(railA, jx, pStdL, [bx])
      ctx.moveTo(jx, railA); ctx.lineTo(jx, yA)
      ctx.stroke()
      ctx.fillStyle = st.closed ? '#37474F' : '#8D6E63'
      ctx.beginPath(); ctx.arc(jx, yA, 2.4 * k, 0, Math.PI * 2); ctx.fill()
      ctx.strokeStyle = wOn
      ctx.beginPath()
      ctx.moveTo(batX + 30 * k, cy); ctx.lineTo(swX - 24 * k, cy)
      ctx.moveTo(swX + 24 * k, cy); ctx.lineTo(swX + 24 * k, yA)
      ctx.moveTo(swX + 24 * k, yA); ctx.lineTo(ax, yA)
      /* 滑片 → 红轨 */
      ctx.moveTo(sliderX, rodY - 10 * k); ctx.lineTo(sliderX, railP)
      hRail(railP, sliderX, pStdR, [pConvL, pStdL, bx])
      ctx.moveTo(pConvR, cy); ctx.lineTo(pConvR, railP)
      ctx.moveTo(pStdR, cy); ctx.lineTo(pStdR, railP)
    }
    ctx.stroke()
    ctx.restore()

    /* 电池 + 开关（左下） */
    if (st.mode === 'amp') {
      drawBatteryPack(ctx, batX, cy, 66 * k, st.closed, k)
      drawKnifeSwitch(ctx, swX, cy, 52 * k, st.closed, k)
    } else {
      /* 学生电源（6 V 可调）：方箱 */
      rr(ctx, batX - 34 * k, cy - 20 * k, 68 * k, 40 * k, 4 * k)
      ctx.fillStyle = '#37474F'; ctx.fill()
      rr(ctx, batX - 26 * k, cy - 14 * k, 52 * k, 16 * k, 3 * k)
      ctx.fillStyle = '#102027'; ctx.fill()
      txt(ctx, `${f2(E_VOLT)} V`, batX, cy - 4 * k, { color: '#4DD0E1', fs: 9 * k, weight: 900, align: 'center', font: MONO })
      txt(ctx, '学生电源', batX, cy + 15 * k, { color: '#CFD8DC', fs: 7.4 * k, weight: 800, align: 'center' })
      drawKnifeSwitch(ctx, swX, cy, 52 * k, st.closed, k)
    }
    hits.push({ type: 'switch', x: swX - 30 * k, y: cy - 22 * k, w: 60 * k, h: 44 * k })

    /* 滑变（四柱） */
    drawRheo4(ctx, g, { on: st.closed, ratio: st.ratio, mode: st.mode }, k)
    txt(ctx, st.mode === 'amp'
      ? `滑动变阻器 ${RHEO_MAX} Ω（限流 · 接 A + D）`
      : `滑动变阻器 ${RHEO_MAX} Ω（分压 · 接 A、B + 滑片）`,
    rheoCx, yBody + bodyH + 26 * k, { color: '#37474F', fs: 8 * k, weight: 900, align: 'center' })
    txt(ctx, st.mode === 'amp' ? `接入 ${c.rr.toFixed(1)} Ω` : `分压段 ${c.rr.toFixed(1)} Ω`, rheoCx, yBody + bodyH + 38 * k, { color: '#EF6C00', fs: 7.8 * k, weight: 900, align: 'center' })
    hits.push({ type: 'slider', x: rheoCx - bodyW * 0.52, y: rodY - 24 * k, w: bodyW * 1.04, h: 46 * k })

    /* 两只表（下沿接线柱落在 cy 上） */
    const mTicks = st.mode === 'amp'
      ? [[0, '0'], [0.5, (Ifs / 2).toFixed(2).replace(/\.?0+$/, '')], [1, `${Ifs}`]]
      : [[0, '0'], [0.5, (Ifs / 2).toFixed(1)], [1, `${Ifs}`]]
    drawMeterBox(ctx, convX, my, R, {
      letter: st.mode === 'amp' ? 'A' : 'V', unit: unit, frac: st.closed ? c.frac : 0,
      ticks: mTicks, sub: '改装表', accent: '#B3261E', over: c.over,
    })
    drawMeterBox(ctx, stdX, my, R, {
      letter: st.mode === 'amp' ? 'A' : 'V', unit: unit,
      frac: st.closed ? Math.min(1.05, (st.mode === 'amp' ? c.I : c.U) / Ifs) : 0,
      ticks: mTicks, sub: '标准表', accent: '#37474F',
      over: st.closed && (st.mode === 'amp' ? c.I : c.U) > Ifs * 1.05,
    })
    txt(ctx, st.closed ? `${st.mode === 'amp' ? c.read.toFixed(3) : c.read.toFixed(2)} ${unit}` : '—',
      convX, my - R * 1.44, { color: c.over ? '#C62828' : '#B3261E', fs: 9 * k, weight: 900, align: 'center' })
    txt(ctx, st.closed ? `${st.mode === 'amp' ? c.I.toFixed(3) : c.U.toFixed(2)} ${unit}` : '—',
      stdX, my - R * 1.44, { color: '#2E7D32', fs: 9 * k, weight: 900, align: 'center' })

    /* 偏差大字 */
    const dTxt = st.closed ? `δ = ${c.errPct >= 0 ? '+' : ''}${c.errPct.toFixed(2)}%` : 'δ = —'
    const dCol = !st.closed ? '#78909C' : Math.abs(c.errPct) <= PASS_PCT ? '#2E7D32' : '#C62828'
    txt(ctx, dTxt, (convX + stdX) / 2, cy + 74 * k, { color: dCol, fs: 11.5 * k, weight: 900, align: 'center', font: MONO })
    if (c.over) {
      txt(ctx, '⚠ 指针打表：立即断开开关', (convX + stdX) / 2, cy + 90 * k, { color: '#C62828', fs: 8 * k, weight: 900, align: 'center' })
    }

    /* 底部控件：Rs/Rf 偏差滑块 + 三个按钮 */
    const ep = B.eps
    txt(ctx, st.mode === 'amp' ? '分流电阻 Rs 实际值调偏' : '分压电阻 Rf 实际值调偏', ep.x, ep.y - 6 * k, { color: '#546E7A', fs: 7.8 * k, weight: 800 })
    const epv = st.mode === 'amp' ? st.epsA : st.epsF
    ctx.save()
    ctx.strokeStyle = '#CFDDD2'; ctx.lineWidth = 4 * k; ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(ep.x + 4 * k, ep.y + 8 * k); ctx.lineTo(ep.x + ep.w - 8 * k, ep.y + 8 * k); ctx.stroke()
    ctx.strokeStyle = '#90A4AE'
    ctx.beginPath(); ctx.moveTo(ep.x + ep.w / 2, ep.y + 8 * k); ctx.lineTo(ep.x + (ep.w * (epv + 12)) / 24, ep.y + 8 * k); ctx.stroke()
    ctx.restore()
    const knobX = ep.x + (ep.w * (epv + 12)) / 24
    ctx.fillStyle = '#5C6BC0'
    ctx.beginPath(); ctx.arc(knobX, ep.y + 8 * k, 6 * k, 0, Math.PI * 2); ctx.fill()
    txt(ctx, `${epv > 0 ? '+' : ''}${epv}%`, ep.x + ep.w + 6 * k, ep.y + 12 * k, { color: '#5C6BC0', fs: 8 * k, weight: 900 })
    hits.push({ type: 'eps', x: ep.x - 6 * k, y: ep.y - 6 * k, w: ep.w + 12 * k, h: 30 * k })

    const btns = [
      ['记录一点', '#2E7D32', 'rec'],
      ['一键五点', '#1565C0', 'auto'],
      ['清空', '#78909C', 'clear'],
    ]
    let bx2 = ep.x + ep.w + 66 * k
    const by2 = ep.y + 6 * k
    for (const [label, col, id] of btns) {
      const w2 = Math.max(58 * k, label.length * 12 * k)
      rr(ctx, bx2, by2 - 12 * k, w2, 24 * k, 12 * k)
      ctx.fillStyle = col; ctx.fill()
      txt(ctx, label, bx2 + w2 / 2, by2 + 1, { color: '#fff', fs: 8.6 * k, weight: 900, align: 'center' })
      hits.push({ type: 'btn', id, x: bx2, y: by2 - 12 * k, w: w2, h: 24 * k })
      bx2 += w2 + 8 * k
    }

    /* 记录表（桌面右侧 / 手机底部薄条） */
    if (B.panel) {
      drawRecord(ctx, B, st, st.rows)
    } else {
      const bh = 46 * k
      const by3 = H - bh - 4 * k
      rr(ctx, 6 * k, by3, W - 12 * k, bh, 8 * k)
      ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill()
      ctx.strokeStyle = '#CFDDD2'; ctx.lineWidth = 1; ctx.stroke()
      const fmt = (v) => (st.mode === 'amp' ? `${v.toFixed(3)} A` : `${v.toFixed(2)} V`)
      txt(ctx, `标准 ${st.closed ? fmt(c.I) : '—'} · 改装 ${st.closed ? fmt(c.read) : '—'} · δ ${st.closed ? `${c.errPct >= 0 ? '+' : ''}${c.errPct.toFixed(1)}%` : '—'}`,
        12 * k, by3 + 15 * k, { color: dCol, fs: Math.max(10.5, 8.4 * k), weight: 900, font: MONO })
      const judge = st.rows.length ? (st.rows.every((r) => Math.abs(r.err) <= PASS_PCT) ? '合格' : '超差') : '未校准'
      txt(ctx, `${judge} · ${st.rows.length} 点`, 12 * k, by3 + 36 * k, { color: '#546E7A', fs: Math.max(9, 7.8 * k), weight: 800 })
    }
  }

  /* ---------- Tab2 交互 ---------- */
  const hitAt = (mx, my) => hitsRef.current.find((h) => mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h)

  const onBenchDown = useCallback((e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    const h = hitAt(pos.x, pos.y)
    if (!h) return
    const st = T2.current
    if (h.type === 'mode') { st.mode = h.id; st.idx = 0; st.rows = []; st.ratio = h.id === 'amp' ? 0.92 : 0.06; bump(); return }
    if (h.type === 'range') { st.idx = h.i; st.rows = []; bump(); return }
    if (h.type === 'switch') { st.closed = !st.closed; ding(); bump(); return }
    if (h.type === 'slider' || h.type === 'eps') {
      if (e.preventDefault) e.preventDefault()
      try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
      dragRef.current = h.type
      applyDrag(h.type, pos.x)
      return
    }
    if (h.type === 'btn') {
      if (h.id === 'clear') { st.rows = []; bump(); return }
      if (h.id === 'rec') { recordPoint(); return }
      if (h.id === 'auto') { autoFive(); return }
    }
  }, [])

  function applyDrag(type, mx) {
    const st = T2.current
    const canvas = canvasRef.current
    const B = benchGeom(canvas.clientWidth, canvas.clientHeight, compact)
    if (type === 'slider') {
      const xL = B.stage.x + 26 * B.k
      const xR = B.stage.x + B.stage.w - 26 * B.k
      const bodyW = Math.min(196 * B.k, (xR - xL) * 0.40)
      const rheoCx = (xL + xR) / 2 + 26 * B.k
      st.ratio = clamp01((mx - (rheoCx - bodyW * 0.42)) / (bodyW * 0.84))
    } else {
      const ep = B.eps
      st[st.mode === 'amp' ? 'epsA' : 'epsF'] = Math.round(Math.max(-12, Math.min(12, ((mx - ep.x) / ep.w) * 24 - 12)))
    }
    bump()
  }

  const onBenchMove = useCallback((e) => {
    if (!dragRef.current) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    applyDrag(dragRef.current, pos.x)
  }, [])

  const onBenchUp = useCallback(() => { dragRef.current = false }, [])

  function currentCalc(ratioOverride) {
    const st = T2.current
    const ratio = ratioOverride == null ? st.ratio : ratioOverride
    return st.mode === 'amp'
      ? ampCircuit({ Ifs: A_SET[st.idx], rr: rrOfRatio(ratio), epsPct: st.epsA, closed: st.closed })
      : voltCircuit({ Ufs: V_SET[st.idx], rr: rrOfRatio(ratio), epsPct: st.epsF, closed: st.closed })
  }

  function recordPoint(ratioOverride) {
    const st = T2.current
    if (!st.closed) { ding('no'); return }
    const c = currentCalc(ratioOverride)
    if (c.over) { ding('no'); return }
    const std = st.mode === 'amp' ? c.I : c.U
    st.rows = [...st.rows, { std, read: c.read, err: c.errPct }].slice(-12)
    ding('ok')
    bump()
  }

  function autoFive() {
    const st = T2.current
    if (!st.closed) st.closed = true
    const pts = st.mode === 'amp' ? ampPoints(A_SET[0]) : voltPoints(V_SET[st.idx])
    const base = { ...st, closed: true, ratio: pts[pts.length - 1].rr / RHEO_MAX }
    T2.current = base
    base.rows = pts.map((p) => {
      const c = st.mode === 'amp'
        ? ampCircuit({ Ifs: A_SET[st.idx], rr: p.rr, epsPct: st.epsA, closed: true })
        : voltCircuit({ Ufs: V_SET[st.idx], rr: p.rr, epsPct: st.epsF, closed: true })
      return { std: st.mode === 'amp' ? c.I : c.U, read: c.read, err: c.errPct }
    })
    ding('ok')
    bump()
  }

  /* ---------- 公共 ---------- */
  function chooseStep(i) {
    const s = S.current
    s.step = i; s.t = 0; s.run = false; s.dinged = false; s.sw = null; s.r = null
    dragRef.current = false
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    dragRef.current = false
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    dragRef.current = false
    if (S.current.tab === 2) {
      T2.current = { mode: 'amp', idx: 0, ratio: 0.92, closed: false, epsA: 0, epsF: 0, rows: [] }
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const ui = stateOf(step, s.t, s)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0; cur.run = true; cur.dinged = false; cur.sw = null; cur.r = null
      dragRef.current = false
    } else {
      cur.t = d; cur.run = true
    }
    lastKey.current = ''
    bump()
  }

  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = calGeom(G)
    const sc = LG.s
    if (Math.abs(dx - LG.swX) <= LG.hSw + 12 * sc && Math.abs(dy - LG.yB) <= 26 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.sw = !st.on
      lastKey.current = ''
      bump()
      return
    }
    const onSlider = dx >= LG.bxL - 14 * sc && dx <= LG.bxR + 14 * sc && dy >= LG.yT - 16 * sc && dy <= LG.yBox + 16 * sc
    if (!onSlider) return
    if (e.preventDefault) e.preventDefault()
    try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
    dragRef.current = 'tab1'
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
    lastKey.current = ''
    bump()
  }, [])

  const onCanvasMove = useCallback((e) => {
    if (dragRef.current !== 'tab1') return
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const G = ecGeom(L)
    const LG = calGeom(G)
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    if (dragRef.current === 'tab1') dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  /* 侧栏 live 卡 */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['满偏电流 Ig', '1.0 mA', '#7DD3FC', 'Ig'],
      ['表头内阻 Rg', `${RG} Ω`, '#A5D6A7', 'Rg'],
      ['满偏电压 Ug', `${f3(UG)} V`, '#FFD54F', 'Ug'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['分流电阻 Rs', `${RsFor(A_SET[0]).toFixed(4)} Ω`, '#FFD54F', 'Rs'],
      ['量程倍数 n', `${(A_SET[0] / IG).toFixed(0)}`, '#7DD3FC', 'n'],
      ['改装后内阻', `${RconvAmp(A_SET[0]).toFixed(3)} Ω`, '#A5D6A7', 'R内'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['分压电阻 Rf', `${RfFor(3)} Ω`, '#FFD54F', 'Rf'],
      ['量程倍数 n', `${(3 / UG).toFixed(0)}`, '#7DD3FC', 'n'],
      ['改装后内阻', `${RconvVolt(3)} Ω`, '#A5D6A7', 'RV'],
    ]
  } else {
    liveItems = [
      ['标准表（真值）', ui.on ? `${f3(ui.c.I)} A` : '—', ui.on ? '#2E7D32' : '#78909C', '标准'],
      ['改装表读数', ui.on ? `${f3(ui.c.read)} A` : '—', ui.on ? '#1565C0' : '#78909C', '改装'],
      ['偏差 δ', ui.on ? `${ui.c.errPct >= 0 ? '+' : ''}${ui.c.errPct.toFixed(2)}%` : '—', Math.abs(ui.c.errPct) <= PASS_PCT ? '#2E7D32' : '#C62828', 'δ'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL

  if (tab === 2) {
    const st = T2.current
    const c2 = st.mode === 'amp'
      ? ampCircuit({ Ifs: A_SET[st.idx], rr: rrOfRatio(st.ratio), epsPct: st.epsA, closed: st.closed })
      : voltCircuit({ Ufs: V_SET[st.idx], rr: rrOfRatio(st.ratio), epsPct: st.epsF, closed: st.closed })
    const t2 = st.mode === 'amp' ? 'amp' : 'volt'
    return (
      <SceneShell title="电表改装与校准" tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <div style={styles.workspace}>
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              style={styles.canvasAbs}
              onPointerDown={onBenchDown}
              onPointerMove={onBenchMove}
              onPointerUp={onBenchUp}
              onPointerCancel={onBenchUp}
            />
            {compact && <div style={styles.hintStrip}>{HINT_COMPACT}</div>}
            <span data-role="mc-status" style={styles.srOnly}>
              {[
                t2 === 'amp' ? '电流表' : '电压表',
                st.idx === 0 ? '小档' : '大档',
                st.closed ? `标准 ${t2 === 'amp' ? `${c2.I.toFixed(3)} A` : `${c2.U.toFixed(2)} V`}` : '标准 —',
                st.closed ? `改装 ${t2 === 'amp' ? `${c2.read.toFixed(3)} A` : `${c2.read.toFixed(2)} V`}` : '改装 —',
                st.closed ? `偏差 ${c2.errPct >= 0 ? '+' : ''}${c2.errPct.toFixed(2)}%` : '偏差 —',
                st.rows.length ? (st.rows.every((r) => Math.abs(r.err) <= PASS_PCT) ? '合格' : '超差') : '未校准',
                `${st.rows.length} 点`,
              ].join(' ')}
            </span>
          </div>
          {!compact && (
            <aside className="scene-side" data-mp-keep="1" style={styles.side2}>
              <div style={styles.sideScroll}>
                <div style={styles.panelHead}>
                  <div style={styles.panelTitle}>🔧 自己动手 · 校准台</div>
                  <div style={styles.panelSub}>{RIGHT_TIP}</div>
                </div>
                <Section title="现在在做什么" color="#1565C0">
                  <div style={{ fontSize: 12.4, lineHeight: 1.6, color: '#37474F' }}>
                    {t2 === 'amp' ? '改装电流表与标准电流表串在同一回路，滑变限流，滑片从最大阻值慢慢减小。' : '滑变接成分压器，两只电压表并联在滑片与负极之间，滑片从最左端慢慢右移。'}
                    <br />
                    <b>{t2 === 'amp' ? `标准 ${st.closed ? c2.I.toFixed(3) : '—'} A / 改装 ${st.closed ? c2.read.toFixed(3) : '—'} A` : `标准 ${st.closed ? c2.U.toFixed(2) : '—'} V / 改装 ${st.closed ? c2.read.toFixed(2) : '—'} V`}</b>
                    {'  '}δ = <b style={{ color: Math.abs(c2.errPct) <= PASS_PCT ? '#2E7D32' : '#C62828' }}>{st.closed ? `${c2.errPct >= 0 ? '+' : ''}${c2.errPct.toFixed(2)}%` : '—'}</b>
                  </div>
                </Section>
                <Section title="怎么做" color="#2E7D32">
                  <ol style={styles.ol}>
                    <li><RichText text="点量程（**0.6 A / 3 A** 或 **1 V / 3 V**）—— 只给本台真能校到的档位。" /></li>
                    <li><RichText text="**合闸前滑片先置最大阻值**：本台 0 Ω 时电流约 9.5 A，表会打表。" /></li>
                    <li><RichText text="拖滑片取 4 点以上（**25/50/75/100% 满偏**），每点同时读两只表，点「记录一点」。" /></li>
                    <li><RichText text="看 δ：**|δ| ≤ 2.5%** 判合格；超差就把 Rs / Rf 偏差滑块拉回来。" /></li>
                  </ol>
                </Section>
                <Section title="误差怎么读" color="#C62828">
                  <ul style={styles.ul}>
                    <li><RichText text="Rs 偏大 → 分流变弱 → 表头电流偏大 → 读数**偏大**；偏小则读数偏小。" /></li>
                    <li><RichText text="Rf 偏大 → 分压过多 → 表头电压偏小 → 读数**偏小**。" /></li>
                    <li><RichText text="差值不是误差：δ 必须除以**真值**（标准表读数）。" /></li>
                  </ul>
                </Section>
                <Section title="本台边界（实话）" color="#6A1B9A">
                  <div style={{ fontSize: 12, lineHeight: 1.6, color: '#455A64' }}>
                    电流表台电源 3 V：0.6 A 档可达 0.148 ~ 9.47 A，所以滑片不能拧到底；电压表台电源 6 V：3 V 档能校到满偏，<b>15 V 档需要 15 V 电源，本台不提供</b>。
                  </div>
                </Section>
                {!compact && <div style={{ ...styles.footNote, marginTop: 10 }}>{HINT_FULL}</div>}
              </div>
            </aside>
          )}
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell title="电表改装与校准" tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" data-step={i} style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
              <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
                {running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              style={styles.canvasAbs}
              onPointerDown={onCanvasDown}
              onPointerMove={onCanvasMove}
              onPointerUp={onCanvasUp}
              onPointerCancel={onCanvasUp}
              data-t={s.t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={s.run ? '1' : '0'}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '电表改装与校准' : '⚡ 电表改装与校准'}</div>
                {!compact && <div style={styles.panelSub}>{RIGHT_TIP}</div>}
              </div>
              {!compact && <span style={styles.badge}>电学 · 电表改装</span>}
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

            <div data-role="live" style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k2, v, color, short]) => (
                <div key={k2} style={styles.liveItem}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k2}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35, wordBreak: 'break-word' }}>{v}</b>
                </div>
              ))}
            </div>
            {ui.manual && (
              <div style={styles.manualHint}>手动模式：已点击开关 / 拖动滑片（点「▶ 演示」或切换步骤恢复自动）</div>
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
                {LESSON.steps[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {LESSON.notes[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={LESSON.conclusion[step]} /></div></Section>
            {compact && <div style={{ ...styles.footNote, fontSize: 9.5 }}>{footNote}</div>}
          </div>

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 54px' } : null) }}>
            <button type="button" data-act="primary" style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
              {primaryLabel}
            </button>
            {!compact && <div style={styles.footNote}>{footNote}</div>}
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>
        <span style={{ ...styles.sectionBar, background: color }} />
        {title}
      </div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

/* ================================================================== */
/* 样式（与电学暗场模板同一套）                                            */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' },
  demoPaneStack: { flex: '0 0 56%' },
  canvasWrap: { flex: 1, minHeight: 0, position: 'relative', display: 'flex' },
  canvasAbs: { width: '100%', height: '100%', display: 'block', touchAction: 'none' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
  hintStrip: { position: 'absolute', left: 8, top: 2, right: 8, padding: '2px 8px', borderRadius: 7, background: 'rgba(255,255,255,0.94)', border: '1px solid #DCE6DF', fontSize: 9.6, lineHeight: 1.3, color: '#4B6270', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  side: { width: 372, flex: '0 0 372px', borderLeft: '1px solid #E3EBE6', background: '#FFFFFF', display: 'flex', flexDirection: 'column', minHeight: 0 },
  side2: { width: 340, flex: '0 0 340px', borderLeft: '1px solid #E3EBE6', background: '#FFFFFF', display: 'flex', flexDirection: 'column', minHeight: 0 },
  sideCompact: { width: 330, flex: '0 0 330px' },
  sideStack: { width: '100%', flex: '1 1 auto', borderLeft: 'none', borderTop: '1px solid #E3EBE6' },
  sideScroll: { flex: 1, minHeight: 0, overflowY: 'auto', padding: '10px 12px 6px' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  panelTitle: { fontSize: 16.5, fontWeight: 900, color: '#1B2A33', lineHeight: 1.25 },
  panelSub: { fontSize: 11, color: '#7A8B95', marginTop: 3 },
  badge: { fontSize: 10.5, fontWeight: 800, color: '#1565C0', background: '#E8F1FB', borderRadius: 8, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  stepBtn: { fontSize: 12, fontWeight: 800, color: '#4B6270', background: '#F1F5F8', border: '1px solid #E0E8EE', borderRadius: 8, padding: '5px 9px', cursor: 'pointer' },
  stepOn: { fontSize: 12, fontWeight: 900, color: '#FFFFFF', background: '#1565C0', border: '1px solid #1565C0', borderRadius: 8, padding: '5px 9px', cursor: 'pointer' },
  railRow: { display: 'flex', gap: 4, padding: '4px 6px', overflowX: 'auto', borderBottom: '1px solid #E3EBE6', background: '#FFFFFF' },
  railBtn: { fontSize: 10.5, fontWeight: 800, color: '#4B6270', background: '#F1F5F8', border: '1px solid #E0E8EE', borderRadius: 7, padding: '4px 7px', whiteSpace: 'nowrap', cursor: 'pointer' },
  railOn: { color: '#FFFFFF', background: '#1565C0', border: '1px solid #1565C0' },
  railGo: { color: '#FFFFFF', background: '#F57C00', border: '1px solid #F57C00', marginLeft: 'auto' },
  busy: { opacity: 0.6, cursor: 'progress' },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, padding: '8px 9px', background: '#F7FAFC', border: '1px solid #E3EBF2', borderRadius: 10, marginBottom: 8 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', padding: '5px 7px', gap: 4 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10.5, color: '#6B7A83', fontWeight: 700, minWidth: 0 },
  manualHint: { fontSize: 10.5, color: '#B26A00', background: '#FFF6E5', border: '1px solid #FFE0B2', borderRadius: 8, padding: '5px 8px', marginBottom: 8 },
  section: { marginBottom: 10 },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 900, marginBottom: 4 },
  sectionBar: { width: 3, height: 13, borderRadius: 2 },
  sectionBody: { fontSize: 12.4, lineHeight: 1.62, color: '#37474F' },
  ol: { margin: 0, paddingLeft: 18 },
  ul: { margin: 0, paddingLeft: 16 },
  sideFooter: { padding: '8px 12px 10px', borderTop: '1px solid #E3EBE6', background: '#FFFFFF' },
  primary: { width: '100%', fontSize: 13.5, fontWeight: 900, color: '#FFFFFF', background: 'linear-gradient(180deg,#FB8C00,#F57C00)', border: 'none', borderRadius: 10, padding: '10px 12px', cursor: 'pointer' },
  footNote: { fontSize: 10, color: '#8A9BA5', lineHeight: 1.5, marginTop: 6 },
}