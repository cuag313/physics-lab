import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import InfoDock from '../ui/InfoDock'
import BuilderPalette from '../ui/BuilderPalette'
import BuilderSVG from '../simple3d/BuilderSVG.jsx'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { TYPES } from './electricSvgInstruments.js'
import { CFG } from '../engine/electricLab.js'
import { symBattery, symBulb, symMeter, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'

/**
 * PracticeRheostatScene — 练习使用滑动变阻器（电学第 3 项，沿用「简单电路 / 串并联」暗场模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认结构（电阻丝/金属杆/滑片/四个接线柱）→ ② 一上一下接法（A、D 接入，闭合前滑片置最大）
 *                  → ③ 移动滑片（R₁↓ → I↑ → 灯变亮，I–R 曲线）→ ④ 对比与易错（同上短路 / 同下定值）
 *                  画布点击开关可手动通断，拖动滑片可手动改阻值（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材），保持原样冻结
 */

/* ==================== 口径：全部由 CFG 派生 ==================== */
const E = CFG.VS.V              // 3.0 V
const rIn = CFG.VS.r            // 0.1 Ω
const RMAX = CFG.RHEO_MAX       // 10 Ω（与引擎、Tab2 BuilderSVG 同口径）
const BULB_R = CFG.BULB_R       // 5.0 Ω
const BULB_P = CFG.BULB_RATED   // 1.8 W
const AMM_FS = CFG.AMM_FS       // 0.6 A
const VOLT_FS = CFG.VOLT_FS     // 3.0 V
const RATED_I = 2               // 铭牌允许通过的最大电流 2 A（课本常见规格；引擎只约束 RHEO_MAX）

const I_MAX = E / (BULB_R + RMAX + rIn)   // 0.198675 A（滑片最右、接入阻值最大）
const I_MIN = E / (BULB_R + rIn)          // 0.588235 A（滑片最左、接入阻值为 0）
const UR_MAX = I_MAX * RMAX               // 1.98675 V
const UL_MAX = I_MAX * BULB_R             // 0.99338 V
const UL_MIN = I_MIN * BULB_R             // 2.94118 V
const brightOf = (I) => Math.min(1, (I * I * BULB_R) / BULB_P)
const pctOf = (I) => Math.round(brightOf(I) * 100)
const PCT_MAX = pctOf(I_MAX)  // 11
const PCT_MIN = pctOf(I_MIN)  // 96

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

function posLabel(r) {
  if (r >= 0.985) return '滑片在最右端 B（阻值最大）'
  if (r <= 0.015) return '滑片在最左端 A（阻值为 0）'
  return `滑片在中间（距 A 端 ${Math.round(r * 100)}%）`
}

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 8.8, 10.2, 8.8]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5], SUM: 5.6, CONC: 6.8 }
const TL1 = { HL: 0.6, CLOSE: 2.4, CLOSE1: 2.58, LIT0: 2.6, LIT1: 3.1, CONC: 6.6 }
const TL2 = { CLOSE: 0.6, CLOSE1: 0.78, LIT0: 0.8, LIT1: 1.3, M0: 1.8, M1: 7.2, CONC: 8.6 }
const TL3 = { R: [1.0, 2.2, 3.4, 4.6], WARN: 5.6, CONC: 6.8 }

const TOP_TITLE = [
  '① 认识滑动变阻器：电阻丝、金属杆、滑片与四个接线柱',
  '② 一上一下接法：A、D 接入，闭合前滑片置于阻值最大端',
  '③ 移动滑片：R₁ 变小 → 电流变大 → 灯泡变亮',
  '④ 对比与易错：一上一下才有效 · 同上短路 · 同下定值',
]
const STEPS = [
  { short: '① 认结构' },
  { short: '② 一上一下' },
  { short: '③ 移滑片' },
  { short: '④ 对比易错' },
]
const CHIPS = [
  [`滑动变阻器 ${RMAX} Ω ${RATED_I} A`, '电阻丝', '金属杆', '滑片 P', '4 个接线柱'],
  ['接入：A、D（一上一下）', `滑片最右 → R₁ = ${f1(RMAX)} Ω`, `E = ${f2(E)} V · r = ${rIn} Ω`, `R_L = ${f1(BULB_R)} Ω`],
  [`E = ${f2(E)} V · r = ${rIn} Ω`, `R_L = ${f1(BULB_R)} Ω`, `R₁ = 0 ~ ${RMAX} Ω`, `电流表 ${AMM_FS} A · 电压表 ${VOLT_FS} V`],
  ['A、D：R 随滑片变', 'C、D：R = 0', `A、B：R = ${RMAX} Ω 定值`],
]

const STEP_CANVAS = [
  [
    '滑动变阻器：电阻丝绕在瓷筒上，上面是一根金属杆',
    '滑片 P 把金属杆和电阻丝连起来，可在电阻丝上滑动',
    '下排 A、B 接电阻丝两端；上排 C、D 接金属杆两端',
    '滑片移动 → 接入电路的电阻丝长度改变 → 电阻改变',
  ],
  [
    '先断开开关：把滑动变阻器的 A、D 两柱接入电路（一上一下）',
    '闭合前滑片移到最右端 B：接入 A → 滑片 段最长，R₁ = 10.0 Ω 最大',
    '闭合开关：电流最小 I ≈ 0.20 A，灯泡最暗；电压表 U_R ≈ 1.99 V',
    '闭合前把滑片放在阻值最大处，是为了保护电路（防止电流过大）',
  ],
  [
    '闭合开关，滑片从最右端（阻值最大）缓慢向左端移动',
    '滑片左移 → 接入段变短 → R₁ 变小 → 电流表读数变大 → 灯变亮',
    'R₁ = 10 Ω 时 I ≈ 0.20 A；R₁ = 0 时 I ≈ 0.59 A（灯最亮）',
    '电压表并在滑变两端：U_R = IR₁，随 R₁ 减小而减小（R₁ = 0 时 U_R = 0）',
  ],
  [
    '一上一下接入才能改变电阻：A、D 或 B、C（一个上柱 + 一个下柱）',
    '同接上面两柱 C、D：只接入金属杆 → 电阻丝没接入 → 短路（R = 0）',
    '同接下面两柱 A、B：整根电阻丝接入 → 定值电阻 R = 10 Ω，滑片不起作用',
    '易错：滑片靠近下接线柱时接入电阻变小，远离时变大',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '认识滑动变阻器的结构（电阻丝、金属杆、滑片、四个接线柱），学会「**一上一下**」限流接法：闭合开关前把滑片置于阻值最大处，移动滑片改变接入电阻，观察电流、电压和灯泡亮度怎样变化。',
  principle: [
    '**① 原理**：滑动变阻器靠改变接入电路中**电阻丝的长度**来改变电阻 —— 滑片 P 与电阻丝接触，把电阻丝分成两段。',
    '**② 接法**：必须**一上一下**接入（上排 C、D 接金属杆，下排 A、B 接电阻丝两端）。接 A、D 时：电流走 A → 电阻丝左段 → 滑片 → 金属杆 → D，接入电阻 = 滑片到 A 那一段（0 ~ 10 Ω 可调）。',
    `**③ 规律**：串联电路中 \`I = E/(R_L + R₁ + r)\`，R₁ 变小 → I 变大 → 灯泡变亮；R₁ 变大 → I 变小 → 灯泡变暗（I 与 R₁ 不成正比）。`,
    '**④ 保护**：闭合开关前，滑片必须移到**阻值最大处**（接 A、D 时滑到最右端 B），防止电流过大烧坏灯泡和电源。',
  ].join('\n'),
  apparatus: [
    '**① Tab1（电路演示）**：电池组（E = 3.0 V，r = 0.1 Ω）、开关、小灯泡 L（额定 3 V / 1.8 W，R = 5.0 Ω）、滑动变阻器（10 Ω 2 A）、电流表（量程 0.6 A）、电压表（量程 3.0 V）、导线若干。',
    '**② Tab2（自己动手）**：电池组、蓄电池、灯泡、开关、电阻（5 Ω）、滑变（0 ~ 10 Ω）、电流表、安培表、电压表，自由选取、连线搭建。',
    `**③ 电表规格**：电流表内阻 ${CFG.AMM_R} Ω、电压表内阻 10 MΩ；Tab1 按**理想电表**处理（对读数的影响 < 0.1%）。`,
    '**④ 滑变铭牌**：10 Ω 2 A —— 最大阻值 10 Ω，允许通过的最大电流 2 A（与引擎 CFG.RHEO_MAX 及 Tab2 器材同口径）。',
  ].join('\n'),
  steps: [
    [
      '看左侧结构图：**电阻丝**绕在瓷筒上（下排 A、B 两个接线柱），上面是**金属杆**（上排 C、D 两个接线柱），**滑片 P** 把金属杆和电阻丝连起来。',
      '点「▶ 演示」：画面依次点亮 **电阻丝 → 金属杆 → 滑片 P → 四个接线柱**。',
      '看清：滑片 P 压在电阻丝上，滑片移动时，**接入电路的电阻丝长度**随之改变 → 电阻改变。',
      `铭牌「${RMAX} Ω ${RATED_I} A」：最大阻值 ${RMAX} Ω，允许通过的最大电流 ${RATED_I} A。`,
    ],
    [
      '点「▶ 演示」：先断开开关，把滑动变阻器的 **A、D 两个接线柱（一上一下）** 接入电路 —— 不是同接上面两柱，也不是同接下面两柱。',
      `闭合前把滑片移到 **最右端 B**：接入的是 A → 滑片 这一段电阻丝，此时最长，**R₁ = ${f1(RMAX)} Ω 最大**。`,
      `闭合开关：电流表读数 **I ≈ ${f2(I_MAX)} A**（最小），灯泡最暗；电压表并在滑变两端：**U_R ≈ ${f2(UR_MAX)} V**。`,
      '想一想：为什么闭合前要先把滑片放到阻值最大处？—— 保护电路，防止电流过大烧坏灯泡。',
    ],
    [
      '点「▶ 演示」：闭合开关后，滑片从最右端（阻值最大）**缓慢向左端移动**。',
      `观察电流表：R₁ 从 ${RMAX} Ω 减小到 0 → I 从 **${f2(I_MAX)} A** 增大到 **${f2(I_MIN)} A**，灯泡由暗变亮（亮度 ${PCT_MAX}% → ${PCT_MIN}%）。`,
      `同时看电压表：U_R = IR₁ 从 **${f2(UR_MAX)} V** 减小到 **0 V**（灯泡两端电压 U_L 从 ${f2(UL_MAX)} V 增大到 ${f2(UL_MIN)} V）。`,
      '也可以**直接拖动画面里的滑片**：手动时注意看 R₁、I、亮度怎样跟着变（点「▶ 演示」或切换步骤恢复自动）。',
    ],
    [
      '看对比表第一行「A、D 一上一下」：接入 A → 滑片 段，滑片右移 → 段变长 → R₁ 变大 → I 变小、灯变暗（有效）。',
      '看第二行「B、C 一上一下」：接入 滑片 → B 段，滑片右移 → 段变短 → R₁ 变小 → I 变大、灯变亮（也有效，方向相反）。',
      '看第三行「C、D 同上两柱」：电流只走金属杆，电阻丝没接入 → **R₁ = 0（短路）**，滑片不起作用，会烧坏电源。',
      `看第四行「A、B 同下两柱」：整根电阻丝都接入 → **R₁ = ${RMAX} Ω（定值）**，相当于一个定值电阻，滑片不起作用。`,
    ],
  ],
  notes: [
    [
      '滑动变阻器的**四个接线柱**：上排 C、D（接金属杆），下排 A、B（接电阻丝两端）。',
      '**电阻丝**是电阻的有效部分，绕在瓷筒上；滑片 P 与电阻丝接触，随滑片移动改变接入长度。',
      `铭牌「${RMAX} Ω ${RATED_I} A」：${RMAX} Ω 是最大阻值，${RATED_I} A 是允许通过的最大电流。`,
    ],
    [
      '连接电路时开关要**断开**，滑动变阻器必须**一上一下**接入（如 A、D 两柱）。',
      '闭合开关前，滑片必须移到**阻值最大处**（接 A、D 时滑片在最右端 B）。',
      `电流表**串联**接入，电压表**并联**在滑变两端；量程：电流表 ${AMM_FS} A、电压表 ${VOLT_FS} V。`,
    ],
    [
      '移动滑片要**缓慢**，眼睛注视电流表（防止灯泡过亮烧坏）。',
      `滑片在 A 端（最左）时接入电阻为 0，此时电流最大 ≈ ${f2(I_MIN)} A、灯泡最亮（亮度 ${PCT_MIN}%）。`,
      '电压表测的是**滑动变阻器两端**的电压 U_R，不是灯泡两端电压 U_L。',
    ],
    [
      '易错：**同上两柱（C、D）** → 金属杆直接接通，电阻丝没接入 → **短路**（电流过大，烧电源）。',
      '易错：**同下两柱（A、B）** → 整根电阻丝接入 → 相当于定值电阻，**滑片不起作用**。',
      '判断口诀：**一上一下**才有效；滑片靠近**下接线柱**时接入电阻**变小**，远离时**变大**。',
    ],
  ],
  conclusion: [
    `滑动变阻器由**电阻丝、金属杆、滑片、四个接线柱**组成：上排 C、D 接金属杆，下排 A、B 接电阻丝两端，滑片 P 把两者连起来；铭牌 ${RMAX} Ω ${RATED_I} A 表示最大阻值 ${RMAX} Ω、允许通过的最大电流 ${RATED_I} A。`,
    `接 **A、D（一上一下）**，滑片在最右端 B 时接入电阻最大 **R₁ = ${f1(RMAX)} Ω**，闭合后 **I ≈ ${f2(I_MAX)} A**、**U_R ≈ ${f2(UR_MAX)} V**，灯泡最暗（亮度 ${PCT_MAX}%）。`,
    `滑片左移：R₁ 变小 → I 变大 → 灯泡变亮。R₁ 从 ${RMAX} Ω → 0，I 从 ${f2(I_MAX)} A → ${f2(I_MIN)} A，U_R 从 ${f2(UR_MAX)} V → 0 V，亮度 ${PCT_MAX}% → ${PCT_MIN}%（I 与 R₁ 不成正比）。`,
    `**一上一下**接法才能改变电阻；**同上（C、D）短路 R = 0**；**同下（A、B）定值 ${RMAX} Ω**、滑片不起作用；闭合开关前滑片要放在阻值最大处。`,
  ],
  primaryIdle: ['▶ 演示：认识结构', '▶ 演示：一上一下接入并闭合', '▶ 演示：移动滑片', '▶ 演示：对比四种接法'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：电池组电动势 E = ${f2(E)} V、内阻 r = ${rIn} Ω；小灯泡 R_L = ${f1(BULB_R)} Ω（额定 3 V / ${BULB_P} W，按阻值恒定处理）；滑动变阻器最大阻值 R₁ = ${RMAX} Ω（与引擎 CFG.RHEO_MAX 及 Tab2 器材一致），允许电流 ${RATED_I} A；电流表量程 ${AMM_FS} A、电压表量程 ${VOLT_FS} V，按理想电表处理；导线电阻忽略。接 A、D（一上一下）：接入电阻 R₁ = 滑片到 A 端的电阻（0 ~ ${RMAX} Ω）。I = E/(R_L + R₁ + r)：R₁ = ${RMAX} Ω → I ≈ ${f2(I_MAX)} A、U_R ≈ ${f2(UR_MAX)} V、亮度 ≈ ${PCT_MAX}%；R₁ = 0 → I ≈ ${f2(I_MIN)} A、U_R = 0 V、亮度 ≈ ${PCT_MIN}%。画面点击开关可手动通断，拖动滑片可手动改阻值（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：E=${f2(E)} V · R灯=${f1(BULB_R)} Ω · 滑变 0~${RMAX} Ω`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十六章 电压 电阻 · 第 4 节 变阻器'
const GOLD_D = '#B26A00'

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
      const o = ac.createOscillator()
      const gn = ac.createGain()
      o.type = 'sine'
      o.frequency.value = f
      gn.gain.setValueAtTime(0, t0 + delay)
      gn.gain.linearRampToValueAtTime(g, t0 + delay + 0.012)
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + delay + d)
      o.connect(gn); gn.connect(ac.destination)
      o.start(t0 + delay); o.stop(t0 + delay + d + 0.02)
    }
    if (kind === 'ok') mk(1568, 0.12, 0.06)
    else if (kind === 'warn') { mk(1100, 0.12, 0.06); mk(880, 0.16, 0.05, 0.1) }
    else mk(2093, 0.14, 0.05)
  } catch { /* 忽略音频错误 */ }
}

/* ==================== 布局几何 ==================== */
const PW = 300
function ecLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k, H = h / k
  /* 画布 CSS 宽 < 760 px（手机横屏）时不出右侧 300 px 板书栏：那栏在 k≈0.56 下字只有 6.7 px 看不清，
     还把主图挤到左边。窄屏改单栏：主图居中吃满整幅，实时读数看右栏 DOM 实时卡。桌面/平板（≥760）走原分支。 */
  const narrow = w < 760
  return { k, W, H, narrow, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}
function ecGeom(L) {
  const pw = L.narrow ? 0 : PW
  const panelX = L.right - 16 - pw
  const x0 = L.left + 14
  const stageRight = L.narrow ? L.right - 16 : panelX - 14
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  return { PW: pw, narrow: !!L.narrow, k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom, panelX, x0, stageRight, stageTop, stageBot, stageW, cx }
}

/** ②③ 回路几何：上横线（金属杆高度 yT）走滑变，左竖线灯泡、右竖线电流表、下横线电池 + 开关、滑变上方电压表 */
function loopGeom(G) {
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 36
  const availH = availBot - availTop
  let loopW = Math.min(G.stageW - 12, 340)
  let s = 1, loopH = 1
  for (; loopW >= 200; loopW -= 6) {
    s = Math.max(0.72, Math.min(1.08, loopW / 320))
    loopH = Math.round(loopW * 0.42)
    if (loopH + 190 * s <= availH) break
  }
  const span = loopH + 190 * s
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 100 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2, xR = G.cx + loopW / 2
  const midY = (yT + yB) / 2
  const RW = 118 * s
  const bxL = G.cx - RW / 2, bxR = G.cx + RW / 2
  const rodGap = 24 * s
  const boxH = 17 * s
  const yBoxTop = yT + rodGap
  const yBox = yBoxTop + boxH / 2
  const jog = bxL - 12 * s
  const hMet = symHalf('meter', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const hBulb = 13.5 * s
  const battX = xL + loopW * 0.26
  const swX = xL + loopW * 0.72
  const vTier = yT - 46 * s
  const vR = 14 * s
  const tapL = jog - 24 * s
  const tapR = bxR + 24 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return { loopW, loopH, s, xL, xR, yT, yB, midY, RW, bxL, bxR, rodGap, boxH, yBoxTop, yBox, yBoxBot: yBoxTop + boxH, jog, hMet, hBat, hSw, hBulb, battX, swX, vTier, vR, tapL, tapR, pMin, pMax }
}

/** ②③ 电流路径（红点：电源 + → 开关 → 电流表 → D → 金属杆 → 滑片 → 有效电阻丝段 → A → 灯泡 → 电源 −） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBulb, hBat, hSw, battX, swX, bxL, bxR, jog, yBoxTop, yBox } = LG
  return [
    { x: battX + hBat, y: yB }, { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB }, { x: xR, y: yB },
    { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT },
    { x: ax, y: yT },
    { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox },
    { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: midY - hBulb }, { x: xL, y: midY + hBulb },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
function sliderAt(step, t, userR) {
  if (step !== 1 && step !== 2) return 0.5
  if (userR != null) return clamp01(userR)
  if (step === 1) return 1
  if (t <= TL2.M0) return 1
  return 1 - smooth((t - TL2.M0) / (TL2.M1 - TL2.M0))
}
function leverAt(step, t, userSw) {
  if (userSw !== null) return userSw ? 1 : 0
  if (step === 1) return clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  if (step === 2) return clamp01((t - TL2.CLOSE) / (TL2.CLOSE1 - TL2.CLOSE))
  return 0
}
function stateOf(step, t, userSw, userR) {
  const lever = leverAt(step, t, userSw)
  const on = lever >= 0.999
  const r = sliderAt(step, t, userR)
  const Rr = r * RMAX
  let ramp = 1
  if (on && userSw === null) {
    if (step === 1) ramp = clamp01((t - TL1.LIT0) / (TL1.LIT1 - TL1.LIT0))
    else if (step === 2) ramp = clamp01((t - TL2.LIT0) / (TL2.LIT1 - TL2.LIT0))
  }
  const I = on ? (E / (BULB_R + Rr + rIn)) * ramp : 0
  const bright = on ? brightOf(I) : 0
  return {
    lever, on, r, Rr, ramp,
    manual: userSw !== null || userR != null,
    I,
    UR: I * Rr,
    UL: I * BULB_R,
    P: I * I * BULB_R,
    bright,
    pct: Math.round(bright * 100),
  }
}

/* ==================== 基础绘制工具 ==================== */
function fitFs(ctx, text, fs, maxW, font = FONT, weight = 800) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  const w = ctx.measureText(text).width
  ctx.restore()
  if (w <= maxW || maxW <= 0) return fs
  return Math.max(5, fs * (maxW / w))
}

function darkPanel(ctx, x, y, w, h) {
  rr(ctx, x, y, w, h, 12)
  const g = ctx.createLinearGradient(0, y, 0, y + h)
  g.addColorStop(0, 'rgba(22,36,62,0.92)')
  g.addColorStop(1, 'rgba(12,22,42,0.92)')
  ctx.fillStyle = g
  ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.22)'
  ctx.lineWidth = 1
  ctx.stroke()
}

function arrowHead(ctx, x, y, dir, col, size = 3.4) {
  let ang = 0
  if (dir === 'r') ang = 0
  else if (dir === 'd') ang = Math.PI / 2
  else if (dir === 'l') ang = Math.PI
  else if (dir === 'u') ang = -Math.PI / 2
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.fillStyle = hexA(col, 0.95)
  ctx.beginPath()
  ctx.moveTo(size, 0)
  ctx.lineTo(-size * 0.8, -size * 0.72)
  ctx.lineTo(-size * 0.8, size * 0.72)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function pathLen(pts) {
  let L = 0
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return L
}
function samplePath(pts, s) {
  let acc = 0
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i]
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    if (s <= acc + d || i === pts.length - 1) {
      const k = Math.max(0, Math.min(1, (s - acc) / (d || 1)))
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
    }
    acc += d
  }
  return pts[0]
}
function dotsAlong(ctx, pts, { gap, phase, color, r, alpha = 1, rev = false }) {
  const total = pathLen(pts)
  if (total < 4) return
  const off = ((phase % gap) + gap) % gap
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (let s = off; s < total; s += gap) {
    const p = samplePath(pts, rev ? total - s : s)
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* 闸刀开关 */
function drawSwitchSym(ctx, x, y, lever, s, col) {
  const d = 19 * s
  ctx.save()
  ctx.strokeStyle = col
  ctx.fillStyle = col
  ctx.lineWidth = 2.1 * s
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x - d - 4 * s, y); ctx.lineTo(x - d, y)
  ctx.moveTo(x + d, y); ctx.lineTo(x + d + 4 * s, y)
  ctx.stroke()
  ctx.beginPath(); ctx.arc(x - d, y, 2.7 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + d, y, 2.7 * s, 0, Math.PI * 2); ctx.fill()
  ctx.lineWidth = 2.2 * s
  ctx.beginPath()
  ctx.moveTo(x - d, y)
  const a = -0.62 * (1 - lever)
  ctx.lineTo(x - d + Math.cos(a) * d * 2, y + Math.sin(a) * d * 2)
  ctx.stroke()
  ctx.beginPath(); ctx.arc(x + d, y, 1.5 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* 公共：顶部胶囊 */
function topPills(ctx, G, items, x0) {
  if (!items || !items.length) return
  const fs = 8.2
  const maxX = G.panelX - 8
  let x = x0
  for (const [label, col] of items) {
    ctx.save()
    ctx.font = `900 ${fs}px ${FONT}`
    const w = ctx.measureText(label).width + 20
    ctx.restore()
    if (x + w > maxX) break
    const y = G.stageTop - 26
    rr(ctx, x, y, w, 20, 10)
    ctx.fillStyle = hexA(col, 0.16)
    ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55)
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, label, x + w / 2, y + 10.5, { color: col, fs, weight: 900, align: 'center' })
    x += w + 6
  }
}

/* 公共：顶部标题 + 数据条 */
function drawTopBar(ctx, G, title, chips) {
  txt(ctx, title, G.x0, G.top + 20, { color: '#F3F7FB', fs: fitFs(ctx, title, 14.2, G.panelX - 18 - G.x0, FONT, 900), weight: 900 })
  ctx.save()
  ctx.font = `800 8.8px ${FONT}`
  let x = G.x0
  const maxX = G.panelX - 8
  const y = G.top + 34
  for (const c of chips) {
    const w = ctx.measureText(c).width + 16
    if (x + w > maxX) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, c, x + w / 2, y + 10, { color: '#CFD8DC', fs: 8.8, weight: 800, align: 'center' })
    x += w + 5
  }
  ctx.restore()
}

/* 公共：底部红/黄点图例 */
function drawLegend(ctx, G, y1, on) {
  const lx = G.x0 + Math.max(6, (G.stageW - 236) / 2)
  const s1 = '红点：电流方向（电源 + 极 → − 极）'
  const s2 = '黄点：自由电子（− 极 → + 极，与电流方向相反）'
  const fs = Math.min(7.8, fitFs(ctx, s2, 7.8, G.stageW - 26))
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 15, 2.3, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 14, y1, { color: on ? '#FF8A80' : '#78909C', fs, weight: 800 })
  txt(ctx, s2, lx + 14, y1 + 15, { color: on ? '#FFE082' : '#78909C', fs, weight: 800 })
}

function drawBulbGlow(ctx, x, y, r, bright) {
  if (bright <= 0.015) return
  ctx.save()
  const Rg = r * 2.6
  const g = ctx.createRadialGradient(x, y, r * 0.4, x, y, Rg)
  g.addColorStop(0, `rgba(255,213,79,${(0.55 * bright + 0.1).toFixed(3)})`)
  g.addColorStop(0.45, `rgba(255,183,77,${(0.22 * bright).toFixed(3)})`)
  g.addColorStop(1, 'rgba(255,183,77,0)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, Rg, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/* ==================== 舞台 ①：结构认识 ==================== */
function drawStructStage(ctx, G, t, clock) {
  const s = Math.max(0.95, Math.min(1.3, G.stageW / 280))
  const W = 208 * s
  const boxH = 25 * s
  const rodGap = 22 * s
  const cx = G.cx
  const total = 169 * s
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const top0 = availTop + Math.max(0, (availH - total) / 2)
  const yRod = top0 + 40 * s
  const bxL = cx - W / 2, bxR = cx + W / 2
  const yBoxTop = yRod + rodGap
  const yBox = yBoxTop + boxH / 2
  const yBoxBot = yBoxTop + boxH
  const pIdx = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1
  const hlCoil = pIdx >= 0
  const hlRod = pIdx >= 1
  const hlSlider = pIdx >= 2
  const hlPosts = pIdx >= 3
  const pulse = 0.5 + 0.5 * Math.sin(clock * 4.0)
  const GOLD = '#FFD54F', ORANGE = '#FFB74D', CYAN = '#7DD3FC', GREY = '#607D8B', TXT = '#B9C8D6'
  const pMin = bxL + 8 * s, pMax = bxR - 8 * s
  let r = 0.4
  if (pIdx >= 2) r = 0.5 + 0.34 * Math.sin((t - TL0.P[2]) * 2.3)
  const ax = pMin + r * (pMax - pMin)

  /* 电阻体（瓷筒 + 电阻丝） */
  rr(ctx, bxL, yBoxTop, W, boxH, 3 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.42)'; ctx.lineWidth = 0.9 * s
  ctx.beginPath()
  for (let i = 1; i < 26; i++) {
    const tx = bxL + (W * i) / 26
    ctx.moveTo(tx, yBoxTop + 2.2 * s); ctx.lineTo(tx, yBoxBot - 2.2 * s)
  }
  ctx.stroke()
  ctx.restore()
  if (hlSlider) {
    ctx.save()
    ctx.strokeStyle = ORANGE; ctx.lineWidth = 4.0 * s; ctx.lineCap = 'round'
    ctx.shadowColor = 'rgba(255,183,77,0.7)'; ctx.shadowBlur = 8
    ctx.beginPath(); ctx.moveTo(bxL + 2 * s, yBox); ctx.lineTo(ax, yBox); ctx.stroke()
    ctx.restore()
  }
  rr(ctx, bxL, yBoxTop, W, boxH, 3 * s)
  ctx.save()
  ctx.strokeStyle = hlCoil ? ORANGE : GREY
  ctx.lineWidth = hlCoil ? 2.4 * s : 1.6 * s
  if (pIdx === 0) { ctx.shadowColor = hexA(ORANGE, 0.8); ctx.shadowBlur = 10 }
  ctx.stroke()
  ctx.restore()

  /* 金属杆 */
  ctx.save()
  ctx.strokeStyle = hlRod ? CYAN : GREY
  ctx.lineWidth = hlRod ? 3.6 * s : 2.2 * s
  ctx.lineCap = 'round'
  if (pIdx === 1) { ctx.shadowColor = hexA(CYAN, 0.85); ctx.shadowBlur = 10 }
  ctx.beginPath(); ctx.moveTo(bxL, yRod); ctx.lineTo(bxR, yRod); ctx.stroke()
  ctx.restore()

  /* 滑片 P */
  ctx.save()
  const stemCol = hlSlider ? GOLD : '#B0BEC5'
  ctx.strokeStyle = stemCol; ctx.fillStyle = stemCol
  ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round'
  if (pIdx === 2) { ctx.shadowColor = hexA(GOLD, 0.85); ctx.shadowBlur = 8 }
  ctx.beginPath(); ctx.moveTo(ax, yRod); ctx.lineTo(ax, yBoxTop - 5 * s); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax, yBoxTop + 1.5 * s)
  ctx.lineTo(ax - 5.6 * s, yBoxTop - 5.4 * s)
  ctx.lineTo(ax + 5.6 * s, yBoxTop - 5.4 * s)
  ctx.closePath(); ctx.fill()
  ctx.shadowBlur = 0
  ctx.beginPath(); ctx.arc(ax, yRod, 5.6 * s, 0, Math.PI * 2)
  ctx.fillStyle = hlSlider ? GOLD : '#CFD8DC'; ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.3 * s; ctx.stroke()
  ctx.restore()
  txt(ctx, '滑片 P', ax, yRod - 17 * s, { color: hlSlider ? GOLD : TXT, fs: 9.6 * s, weight: 900, align: 'center' })

  /* 四个接线柱 */
  const posts = [
    ['A', bxL, yBox, -1, 1],
    ['B', bxR, yBox, 1, 1],
    ['C', bxL, yRod, -1, -1],
    ['D', bxR, yRod, 1, -1],
  ]
  for (const [name, px, py, dx, dy] of posts) {
    ctx.save()
    if (hlPosts) {
      ctx.strokeStyle = hexA(GOLD, 0.35 + 0.45 * pulse); ctx.lineWidth = 1.6 * s
      ctx.beginPath(); ctx.arc(px, py, (5.6 + 3.2 * pulse) * s, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = GOLD; ctx.shadowColor = 'rgba(255,213,79,0.85)'; ctx.shadowBlur = 8
      ctx.beginPath(); ctx.arc(px, py, 4.4 * s, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.2 * s; ctx.stroke()
    } else {
      ctx.fillStyle = '#0E1A2E'; ctx.strokeStyle = '#90A4AE'; ctx.lineWidth = 1.8 * s
      ctx.beginPath(); ctx.arc(px, py, 4.0 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    ctx.restore()
    txt(ctx, name, px + dx * 12 * s, py + (dy > 0 ? 13.5 * s : -12.5 * s), { color: hlPosts ? GOLD : '#ECEFF1', fs: 12 * s, weight: 900, align: dx > 0 ? 'left' : 'right' })
  }

  /* 标注文字 */
  const rodLab = '金属杆（与滑片相连）→ 上排接线柱 C、D'
  txt(ctx, rodLab, bxL - 4 * s, yRod - 32 * s, { color: hlRod ? CYAN : TXT, fs: fitFs(ctx, rodLab, 8.6 * s, G.stageW - 10), weight: 800 })
  const coilLab = `电阻丝（绕在瓷筒上）· A、B 间总电阻 ${RMAX} Ω`
  txt(ctx, coilLab, cx, yBoxBot + 17 * s, { color: hlCoil ? ORANGE : TXT, fs: fitFs(ctx, coilLab, 8.8 * s, G.stageW - 10), weight: 800, align: 'center' })

  /* 底部提示框 */
  const cw = Math.min(G.stageW - 4, 336)
  const cy0 = yBoxBot + 34 * s
  const ch = 48 * s
  rr(ctx, cx - cw / 2, cy0, cw, ch, 9 * s)
  ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = hlPosts ? hexA(GOLD, 0.6) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = 1.1; ctx.stroke()
  const c1 = '四个接线柱：上排 C、D（金属杆）｜ 下排 A、B（电阻丝）'
  const c2 = '接 A、D：接入段 = A → 滑片；滑片左移 → 段变短 → 电阻变小'
  txt(ctx, c1, cx, cy0 + 15 * s, { color: hlPosts ? GOLD : TXT, fs: fitFs(ctx, c1, 8.4 * s, cw - 14), weight: 900, align: 'center' })
  txt(ctx, c2, cx, cy0 + 33 * s, { color: hlSlider ? '#FFE082' : '#90A4AE', fs: fitFs(ctx, c2, 8.0 * s, cw - 14), weight: 800, align: 'center' })
}

/* ==================== 舞台 ②③：限流电路 ==================== */
function drawStageRheo(ctx, G, LG, ui, hl, clock) {
  const { s, yT, yBoxTop, yBox, yBoxBot, bxL, bxR, boxH, RW, pMin, pMax } = LG
  const on = ui.on
  const ax = pMin + ui.r * (pMax - pMin)
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const GOLD = '#FFD54F'
  /* 电阻体 */
  rr(ctx, bxL, yBoxTop, RW, boxH, 3 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.42)'; ctx.lineWidth = 0.9 * s
  ctx.beginPath()
  for (let i = 1; i < 22; i++) {
    const tx = bxL + (RW * i) / 22
    ctx.moveTo(tx, yBoxTop + 2.4 * s); ctx.lineTo(tx, yBoxBot - 2.4 * s)
  }
  ctx.stroke()
  ctx.restore()
  /* 有效电阻丝段：A → 滑片 */
  ctx.save()
  ctx.strokeStyle = on ? '#FFB74D' : '#8D6E63'
  ctx.lineWidth = 3.4 * s; ctx.lineCap = 'round'
  if (on) { ctx.shadowColor = 'rgba(255,183,77,0.65)'; ctx.shadowBlur = 6 }
  ctx.beginPath(); ctx.moveTo(bxL + 1.5 * s, yBox); ctx.lineTo(ax, yBox); ctx.stroke()
  ctx.restore()
  rr(ctx, bxL, yBoxTop, RW, boxH, 3 * s)
  ctx.strokeStyle = ink; ctx.lineWidth = 1.6 * s; ctx.stroke()
  /* 金属杆 */
  ctx.save()
  ctx.strokeStyle = ink; ctx.lineWidth = 2.3 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(bxL, yT); ctx.lineTo(bxR, yT); ctx.stroke()
  ctx.restore()
  /* 滑片 */
  ctx.save()
  const stem = on ? '#FFE082' : '#B0BEC5'
  ctx.strokeStyle = stem; ctx.fillStyle = stem; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(ax, yT); ctx.lineTo(ax, yBoxTop - 4.4 * s); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(ax, yBoxTop + 1.2 * s)
  ctx.lineTo(ax - 4.6 * s, yBoxTop - 4.8 * s)
  ctx.lineTo(ax + 4.6 * s, yBoxTop - 4.8 * s)
  ctx.closePath(); ctx.fill()
  ctx.beginPath(); ctx.arc(ax, yT, 4.8 * s, 0, Math.PI * 2)
  ctx.fillStyle = GOLD; ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.2 * s; ctx.stroke()
  ctx.restore()
  txt(ctx, 'P', ax, yT - 12.5 * s, { color: GOLD, fs: 8.6 * s, weight: 900, align: 'center' })
  /* 接线柱：A、D 有效（金），B、C 未接入（灰） */
  const posts = [
    ['A', bxL, yBox, true, -1, 1],
    ['B', bxR, yBox, false, 1, 1],
    ['C', bxL, yT, false, -1, -1],
    ['D', bxR, yT, true, 1, -1],
  ]
  for (const [name, px, py, active, dx, dy] of posts) {
    ctx.save()
    if (active) {
      const pul = 0.5 + 0.5 * Math.sin(clock * 4.2 + (name === 'A' ? 0 : 1.5))
      ctx.strokeStyle = hexA(GOLD, 0.22 + 0.42 * hl * pul)
      ctx.lineWidth = 1.3 * s
      ctx.beginPath(); ctx.arc(px, py, (4.8 + 2.4 * pul * hl) * s, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = GOLD
      ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 7 * hl
      ctx.beginPath(); ctx.arc(px, py, 3.2 * s, 0, Math.PI * 2); ctx.fill()
      ctx.shadowBlur = 0
      ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.1 * s; ctx.stroke()
    } else {
      ctx.fillStyle = '#0E1A2E'; ctx.strokeStyle = '#607D8B'; ctx.lineWidth = 1.5 * s
      ctx.beginPath(); ctx.arc(px, py, 2.8 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
    }
    ctx.restore()
    txt(ctx, name, px + dx * 7.5 * s, py + (dy > 0 ? 10.5 * s : -9.5 * s), { color: active ? GOLD : '#78909C', fs: 9.8 * s, weight: 900, align: dx > 0 ? 'left' : 'right' })
  }
  return ax
}

function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow) {
  const { loopW, s, xL, xR, yT, yB, midY, bxL, bxR, yBox, yBoxBot, jog, hMet, hBat, hSw, hBulb, battX, swX, vTier, vR, tapL, tapR, pMin, pMax } = LG
  const cx = G.cx
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const gre = on ? '#7CB342' : '#546E7A'
  const hl = step === 2 || ui.manual ? 1 : smooth((t - TL1.HL) / 0.5)
  const ax = pMin + ui.r * (pMax - pMin)

  /* 导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, yBox); ctx.lineTo(bxL, yBox)
  ctx.moveTo(bxR, yT); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(xR, midY - hMet)
  ctx.moveTo(xR, midY + hMet); ctx.lineTo(xR, yB)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, midY - hBulb)
  ctx.moveTo(xL, midY + hBulb); ctx.lineTo(xL, yB)
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表并联引线（并在滑变两端：左线 tapL ↔ 右线 tapR） */
  ctx.save()
  ctx.strokeStyle = gre; ctx.lineWidth = 1.5 * s + 0.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(tapL, yT); ctx.lineTo(tapL, vTier); ctx.lineTo(cx - vR, vTier)
  ctx.moveTo(tapR, yT); ctx.lineTo(tapR, vTier); ctx.lineTo(cx + vR, vTier)
  ctx.stroke()
  ctx.fillStyle = gre
  ctx.beginPath(); ctx.arc(tapL, yT, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(tapR, yT, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  /* 电流方向箭头（红） */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, xR + 9, (midY + hMet + yB) / 2, 'u', ac, sz)
    arrowHead(ctx, (bxR + xR) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, (xL + jog) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, xL - 9, (yT + midY - hBulb) / 2, 'd', ac, sz)
    arrowHead(ctx, (xL + battX - hBat) / 2, yB + 9, 'r', ac, sz)
  }

  /* 流动点：红 = 电流，黄 = 自由电子（反向） */
  if (on) {
    const pts = pathPoints(LG, ax)
    dotsAlong(ctx, pts, { gap: 23, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95 })
    dotsAlong(ctx, pts, { gap: 29, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: true })
  }

  /* 灯泡 */
  drawBulbGlow(ctx, xL, midY, hBulb, ui.bright)
  symBulb(ctx, xL, midY, { scale: s, ink: on ? '#FFE082' : '#90A4AE', r: 13, fill: on && ui.bright > 0.02 ? `rgba(255,213,79,${(0.22 + 0.5 * ui.bright).toFixed(3)})` : '#0E1A2E' })
  txt(ctx, '小灯泡 L', xL + hBulb + 7 * s, midY - 8.5 * s, { color: on ? '#FFE082' : '#90A4AE', fs: 7.8 * s, weight: 800 })
  txt(ctx, `U_L = ${f2(ui.UL)} V`, xL + hBulb + 7 * s, midY + 6.5 * s, { color: on ? '#FFD54F' : '#607D8B', fs: 8.0 * s, weight: 900, font: MONO })

  /* 电流表 */
  symMeter(ctx, xR, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, '电流表', xR - hMet - 6 * s, midY - 9 * s, { color: '#90A4AE', fs: 7.6 * s, weight: 800, align: 'right' })
  txt(ctx, `I = ${f2(ui.I)} A`, xR - hMet - 6 * s, midY + 4.5 * s, { color: on ? '#7DD3FC' : '#607D8B', fs: 9.2 * s, weight: 900, align: 'right', font: MONO })

  /* 电压表 */
  symMeter(ctx, cx, vTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : '#90A4AE', fill: '#0E1A2E' })
  const vLab = '电压表 V（测滑变两端）'
  txt(ctx, vLab, cx, vTier - vR - 25 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: fitFs(ctx, vLab, 7.8 * s, loopW * 0.7), weight: 800, align: 'center' })
  txt(ctx, `U_R = ${f2(ui.UR)} V`, cx, vTier - vR - 10 * s, { color: on ? '#FFD54F' : '#607D8B', fs: 9.2 * s, weight: 900, align: 'center', font: MONO })

  /* 电池组 + 开关 */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  txt(ctx, `电池组 E = ${f2(E)} V`, battX, yB + 20 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: 7.8 * s, weight: 800, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 20 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.8 * s, weight: 800, align: 'center' })

  /* 滑动变阻器（含四个接线柱） */
  drawStageRheo(ctx, G, LG, ui, hl, clock)

  /* 滑变下方读数 */
  txt(ctx, `接入电阻 R₁ = ${f1(ui.Rr)} Ω`, cx, yBoxBot + 12.5 * s, { color: on ? '#FFD54F' : '#B0BEC5', fs: 9.0 * s, weight: 900, align: 'center' })
  txt(ctx, posLabel(ui.r), cx, yBoxBot + 24.5 * s, { color: '#90A4AE', fs: 7.6 * s, weight: 700, align: 'center' })
}

/* ==================== 舞台 ④：四种接法对比 ==================== */
function drawCompare(ctx, G, t) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const R = TL3.R
  const rows = [
    { tag: 'A、D 接入', sub: '一上一下', main: '接入 A → 滑片段：R₁ = 0 ~ 10 Ω 可调', sub2: '滑片右移 → 段变长 → R₁↑ → I↓，灯变暗 ✓', col: '#81C784' },
    { tag: 'B、C 接入', sub: '一上一下', main: '接入 滑片 → B 段：R₁ = 0 ~ 10 Ω 可调', sub2: '滑片右移 → 段变短 → R₁↓ → I↑，灯变亮 ✓', col: '#81C784' },
    { tag: 'C、D 接入', sub: '同上两柱', main: '只接入金属杆（电阻丝没接入）：R₁ = 0', sub2: '短路！电流过大，烧坏电源，滑片不起作用 ✗', col: '#FF8A80' },
    { tag: 'A、B 接入', sub: '同下两柱', main: `整根电阻丝接入：R₁ = ${RMAX} Ω（定值）`, sub2: '相当于定值电阻，滑片不起作用，灯亮度不变 ✗', col: '#FFB74D' },
  ]
  const rowH = 50, gap = 8, headH = 22, warnH = 42, banH = 32
  const total = headH + 4 * (rowH + gap) + 8 + warnH + gap + banH
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  let y = availTop + Math.max(0, (availH - total) / 2)
  const head = '四种接法对比（都把滑片向右移，看电阻怎么变）'
  txt(ctx, head, x0 + 2, y + 9, { color: '#ECEFF1', fs: fitFs(ctx, head, 10.2, W - 6), weight: 900 })
  y += headH
  rows.forEach((row, i) => {
    const shown = t >= R[i]
    const latest = shown && (i === 3 || t < R[i + 1])
    rr(ctx, x0, y, W, rowH, 9)
    ctx.fillStyle = shown ? hexA(row.col, 0.13) : 'rgba(255,255,255,0.035)'
    ctx.fill()
    ctx.strokeStyle = shown ? hexA(row.col, latest ? 0.95 : 0.5) : 'rgba(255,255,255,0.10)'
    ctx.lineWidth = latest ? 1.6 : 1
    ctx.stroke()
    if (!shown) {
      txt(ctx, `第 ${i + 1} 种接法`, x0 + 14, y + rowH / 2, { color: '#546E7A', fs: 8.6, weight: 800 })
      y += rowH + gap
      return
    }
    rr(ctx, x0 + 8, y + 8, 74, rowH - 16, 7)
    ctx.fillStyle = hexA(row.col, 0.2); ctx.fill()
    ctx.strokeStyle = hexA(row.col, 0.8); ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, row.tag, x0 + 8 + 37, y + 17, { color: row.col, fs: fitFs(ctx, row.tag, 9.2, 68), weight: 900, align: 'center' })
    txt(ctx, row.sub, x0 + 8 + 37, y + rowH - 14, { color: '#CFD8DC', fs: 7.0, weight: 700, align: 'center' })
    const tx = x0 + 92
    const tw = W - 92 - 8
    txt(ctx, row.main, tx, y + 17, { color: '#ECEFF1', fs: fitFs(ctx, row.main, 8.6, tw), weight: 900 })
    txt(ctx, row.sub2, tx, y + rowH - 14, { color: row.col, fs: fitFs(ctx, row.sub2, 8.0, tw), weight: 800 })
    y += rowH + gap
  })
  /* 易错提示条 */
  y += 2
  const warnOn = t >= TL3.WARN
  rr(ctx, x0, y, W, warnH, 9)
  ctx.fillStyle = warnOn ? 'rgba(255,138,128,0.13)' : 'rgba(255,255,255,0.035)'; ctx.fill()
  ctx.strokeStyle = warnOn ? 'rgba(255,138,128,0.75)' : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1.1; ctx.stroke()
  const w1 = '易错：同上两柱 C、D → 金属杆接通，电阻丝没接入 → 短路！'
  const w2 = '同下两柱 A、B → 整根电阻丝接入 → 定值电阻，滑片不起作用'
  txt(ctx, w1, x0 + 12, y + 13, { color: warnOn ? '#FF8A80' : '#546E7A', fs: fitFs(ctx, w1, 8.6, W - 24), weight: 900 })
  txt(ctx, w2, x0 + 12, y + 29, { color: warnOn ? '#FFCC80' : '#546E7A', fs: fitFs(ctx, w2, 8.4, W - 24), weight: 800 })
  y += warnH + gap
  /* 结论横幅 */
  const conOn = t >= TL3.CONC
  rr(ctx, x0, y, W, banH, 9)
  ctx.fillStyle = hexA('#81C784', conOn ? 0.2 : 0.06); ctx.fill()
  ctx.strokeStyle = hexA('#81C784', conOn ? 0.9 : 0.3); ctx.lineWidth = 1.2; ctx.stroke()
  const ban = `一上一下才有效：接入电阻 0 ~ ${RMAX} Ω 连续可调（限流接法）`
  txt(ctx, ban, x0 + W / 2, y + banH / 2 + 1, { color: conOn ? '#81C784' : '#607D8B', fs: fitFs(ctx, ban, 9.4, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C', red = '#FF8A80'
  if (step === 0) {
    return {
      tiles: [
        ['总电阻 R₁', `${RMAX} Ω`, gold],
        ['允许电流', `${RATED_I} A`, blue],
        ['接线柱', '4 个', green],
      ],
      status: '○ 认识结构：电阻丝 · 金属杆 · 滑片 P · 四个接线柱',
      col: '#FFD54F',
    }
  }
  if (step === 1) {
    return {
      tiles: [
        ['接入电阻 R₁', `${f1(ui.Rr)} Ω`, gold],
        ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey],
        ['R₁ 电压 U_R', `${f2(ui.UR)} V`, ui.on ? green : grey],
      ],
      status: ui.on ? '● 通路 · A、D 一上一下接入，滑片最右端（R₁ 最大）' : '○ 开关断开 · 先接 A、D，滑片移到最右端 B',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 2) {
    return {
      tiles: [
        ['接入电阻 R₁', `${f1(ui.Rr)} Ω`, gold],
        ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey],
        ['灯泡亮度', `${ui.pct}%`, ui.on ? gold : grey],
      ],
      status: ui.on ? '● 通路 · 滑片左移：R₁ ↓ → I ↑ → 灯变亮' : '○ 开关断开 · 闭合开关后再移动滑片',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [
      ['一上一下', t >= TL3.R[0] ? 'R 可变' : '—', t >= TL3.R[0] ? green : grey],
      ['同上 C、D', t >= TL3.R[2] ? 'R = 0' : '—', t >= TL3.R[2] ? red : grey],
      ['同下 A、B', t >= TL3.R[3] ? `${RMAX} Ω 定值` : '—', t >= TL3.R[3] ? gold : grey],
    ],
    status: t >= TL3.CONC ? '一上一下有效 ｜ 同上短路 ｜ 同下定值' : '正在逐行对比四种接法…',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '练习使用滑动变阻器', x + 12, y + 15, { color: '#ECEFF1', fs: 11.4, weight: 900 })
  const sub = step === 0 ? '结构：电阻丝 · 金属杆 · 滑片 · 四个接线柱' : step === 1 ? '一上一下接入：A、D 两柱，滑片置最大' : step === 2 ? '限流规律：R₁ ↓ → I ↑ → 灯变亮' : '对比与易错：一上一下才有效'
  txt(ctx, sub, x + 12, y + 32, { color: '#90A4AE', fs: fitFs(ctx, sub, 8.0, w - 24), weight: 700 })
  txt(ctx, STEPS[step].short, x + w - 12, y + 15, { color: '#FFD54F', fs: 7.6, weight: 900, align: 'right' })
  return y + h + 6
}

function drawReadout(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 116
  darkPanel(ctx, x, y, w, h)
  const d = readoutData(step, t, ui)
  const bw = (w - 22 - 12) / 3
  d.tiles.forEach(([lab, val, col], i) => {
    const bx = x + 11 + i * (bw + 6)
    rr(ctx, bx, y + 9, bw, 62, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.10)'; ctx.lineWidth = 0.8; ctx.stroke()
    txt(ctx, lab, bx + bw / 2, y + 22, { color: '#90A4AE', fs: fitFs(ctx, lab, 7.2, bw - 6), weight: 800, align: 'center' })
    txt(ctx, val, bx + bw / 2, y + 46, { color: col, fs: fitFs(ctx, val, 13.2, bw - 10, MONO, 900), weight: 900, align: 'center', font: MONO })
  })
  rr(ctx, x + 11, y + 80, w - 22, 26, 7)
  ctx.fillStyle = hexA(d.col, 0.14); ctx.fill()
  ctx.strokeStyle = hexA(d.col, 0.5); ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, d.status, x + w / 2, y + 93.5, { color: d.col, fs: fitFs(ctx, d.status, 7.8, w - 36), weight: 900, align: 'center' })
  return y + h + 6
}

function formulaLines(step, ui) {
  if (step === 0) {
    return [
      { t: '结构：电阻丝（瓷筒）+ 金属杆 + 滑片 P + 四个接线柱', col: '#CFD8DC' },
      { t: '下排 A、B 接电阻丝两端；上排 C、D 接金属杆两端', col: '#7DD3FC' },
      { t: '接 A、D：电流走 A → 电阻丝左段 → 滑片 → 金属杆 → D', col: '#FFD54F' },
      { t: `接入电阻 = 滑片到 A 段的电阻（0 ~ ${RMAX} Ω 可调）`, col: '#A5D6A7' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '连接：A、D 两柱接入（一上一下），开关断开', col: '#CFD8DC' },
        { t: `滑片移到最右端 B → R₁ = ${f2(RMAX)} Ω（最大）`, col: '#FFD54F', mono: true },
        { t: `闭合后：I = E/(R_L + R₁ + r) = 3.0/(5.0 + 10.0 + 0.1)`, col: '#7DD3FC', mono: true },
        { t: `闭合后：I ≈ ${f2(I_MAX)} A，U_R ≈ ${f2(UR_MAX)} V（滑片最右）`, col: '#A5D6A7', mono: true },
      ]
    }
    return [
      { t: `I = E/(R_L + R₁ + r) = 3.0/(5.0 + ${f2(ui.Rr)} + 0.1)`, col: '#7DD3FC', mono: true, big: true },
      { t: `I ≈ ${f2(ui.I)} A（滑片在阻值最大处，电流最小）`, col: '#7DD3FC', mono: true },
      { t: `U_R = IR₁ ≈ ${f2(ui.UR)} V，U_L = IR_L ≈ ${f2(ui.UL)} V`, col: '#FFD54F', mono: true },
      { t: `灯亮度 = P/P额 ≈ ${ui.pct}%（最暗，R₁ 最大）`, col: '#A5D6A7', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '闭合开关：滑片从最右端 B 开始向左移动', col: '#CFD8DC' },
        { t: `R₁ = ${RMAX} Ω 时：I ≈ ${f2(I_MAX)} A，U_R ≈ ${f2(UR_MAX)} V`, col: '#FFD54F', mono: true },
        { t: `R₁ = 0 时：I ≈ ${f2(I_MIN)} A，U_R = 0 V（灯最亮）`, col: '#7DD3FC', mono: true },
        { t: 'R₁ 变小 → 电流变大 → 灯泡变亮', col: '#A5D6A7' },
      ]
    }
    return [
      { t: `R₁ = ${f2(ui.Rr)} Ω → I = E/(R_L + R₁ + r) ≈ ${f2(ui.I)} A`, col: '#7DD3FC', mono: true, big: true },
      { t: `U_R = IR₁ ≈ ${f2(ui.UR)} V，U_L = IR_L ≈ ${f2(ui.UL)} V`, col: '#FFD54F', mono: true },
      { t: `灯亮度 = P/P额 ≈ ${ui.pct}%（${ui.bright >= 0.5 ? '较亮' : '较暗'}）`, col: '#A5D6A7', mono: true },
      { t: 'R₁ ↓ → I ↑ → 灯变亮（I 与 R₁ 不成正比）', col: '#FFB74D' },
    ]
  }
  return [
    { t: `一上一下：接入 R₁ = 0 ~ ${RMAX} Ω，滑片能改变电阻`, col: '#7DD3FC' },
    { t: '同上 C、D：电流只走金属杆 → R₁ = 0（短路）', col: '#FF8A80' },
    { t: `同下 A、B：整根电阻丝接入 → R₁ = ${RMAX} Ω（定值）`, col: '#FFD54F' },
    { t: '闭合前：滑片先移到阻值最大端（保护电路）', col: '#A5D6A7' },
  ]
}

function linesCard(ctx, x, y, w, title, lines) {
  const lh = 13.4
  const h = 22 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  lines.forEach((line, i) => {
    const fs = line.big ? 8.6 : line.mono ? 7.4 : 7.8
    txt(ctx, line.t, x + 11, y + 29 + i * lh, { color: line.col, fs: fitFs(ctx, line.t, fs, w - 22), weight: line.big ? 900 : 700 })
  })
  return y + h + 6
}

function typeCard(ctx, G, step, y) {
  const x = G.panelX, w = G.PW, h = 84
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '四种接法（滑片能否改变电阻）', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['A、D 一上一下', '有效 · 限流', '#81C784', step === 3 || (step >= 1 && step <= 2)],
    ['B、C 一上一下', '有效 · 限流', '#81C784', step === 3],
    ['C、D 同上两柱', 'R = 0 短路', '#FF8A80', step === 3],
    ['A、B 同下两柱', `R = ${RMAX} Ω 定值`, '#FFD54F', step === 3],
  ]
  const bw = (w - 22 - 8) / 2
  items.forEach(([name, sub, col, active], i) => {
    const bx = x + 11 + (i % 2) * (bw + 8)
    const by = y + 23 + Math.floor(i / 2) * 28
    const bh = 24
    rr(ctx, bx, by, bw, bh, 7)
    ctx.fillStyle = active ? hexA(col, 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = active ? hexA(col, 0.9) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = active ? 1.4 : 0.9; ctx.stroke()
    txt(ctx, name, bx + bw / 2, by + 8.5, { color: active ? col : '#78909C', fs: fitFs(ctx, name, 8.2, bw - 8), weight: 900, align: 'center' })
    txt(ctx, sub, bx + bw / 2, by + 17.8, { color: active ? '#ECEFF1' : '#607D8B', fs: fitFs(ctx, sub, 6.9, bw - 8), weight: 700, align: 'center' })
  })
  return y + h + 6
}

function curveCard(ctx, G, ui, y) {
  const x = G.panelX, w = G.PW, h = 82
  darkPanel(ctx, x, y, w, h)
  txt(ctx, 'I–R 曲线：R₁ 变大 → I 变小（非线性）', x + 11, y + 15, { color: '#ECEFF1', fs: 9.0, weight: 900 })
  const px0 = x + 44, px1 = x + w - 16
  const py0 = y + 27, py1 = y + 68
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(px0, py1); ctx.lineTo(px1, py1); ctx.moveTo(px0, py0); ctx.lineTo(px0, py1); ctx.stroke()
  ctx.restore()
  const X = (R) => px0 + 2 + (R / RMAX) * (px1 - px0 - 6)
  const Y = (I) => py1 - 1 - (I / 0.6) * (py1 - py0 - 2)
  ctx.save()
  ctx.strokeStyle = '#64B5F6'; ctx.lineWidth = 1.7; ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 40; i++) {
    const R = (i / 40) * RMAX
    const I = E / (BULB_R + R + rIn)
    if (i === 0) ctx.moveTo(X(R), Y(I)); else ctx.lineTo(X(R), Y(I))
  }
  ctx.stroke()
  ctx.restore()
  txt(ctx, '0', px0 + 2, py1 + 8.5, { color: '#78909C', fs: 6.6, weight: 700, align: 'center' })
  txt(ctx, '5', X(5), py1 + 8.5, { color: '#78909C', fs: 6.6, weight: 700, align: 'center' })
  txt(ctx, `${RMAX} Ω`, X(RMAX), py1 + 8.5, { color: '#78909C', fs: 6.6, weight: 700, align: 'center' })
  txt(ctx, '0.6 A', px0 - 5, py0 + 1, { color: '#78909C', fs: 6.6, weight: 700, align: 'right' })
  /* 当前工作点 */
  const dx = X(ui.Rr), dy = Y(ui.I)
  ctx.save()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(255,213,79,0.5)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(dx, dy); ctx.lineTo(dx, py1); ctx.moveTo(dx, dy); ctx.lineTo(px0, dy); ctx.stroke()
  ctx.setLineDash([])
  ctx.fillStyle = ui.on ? '#FFD54F' : '#78909C'
  if (ui.on) { ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 7 }
  ctx.beginPath(); ctx.arc(dx, dy, 3.2, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  const tag = `${f1(ui.Rr)} Ω → ${f2(ui.I)} A`
  const nearRight = ui.Rr > RMAX * 0.62
  txt(ctx, tag, nearRight ? dx - 6 : dx + 6, Math.max(py0 + 2, dy - 9), { color: ui.on ? '#FFE082' : '#90A4AE', fs: 7.4, weight: 900, align: nearRight ? 'right' : 'left', font: MONO })
  return y + h + 6
}

function resultBox(ctx, G, y, text, col, on) {
  const x = G.panelX, w = G.PW, h = 30
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = hexA(col, on ? 0.2 : 0.08); ctx.fill()
  ctx.strokeStyle = hexA(col, on ? 0.85 : 0.35); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: on ? col : hexA(col, 0.85), fs: fitFs(ctx, text, 8.6, w - 16), weight: 900, align: 'center' })
}

function drawPanel(ctx, G, step, t, ui) {
  let y = headCard(ctx, G, step)
  y = drawReadout(ctx, G, step, t, ui, y)
  y = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', formulaLines(step, ui))
  y = typeCard(ctx, G, step, y)
  if (step === 2) {
    y = curveCard(ctx, G, ui, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '滑片与接法', [
      { t: '接 A、D：有效段 = A → 滑片（左段电阻丝）', col: '#7DD3FC' },
      { t: '滑片右移 → 有效段变长 → R₁ 变大；左移 → R₁ 变小', col: '#FFD54F' },
    ])
  } else if (step === 1) {
    y = linesCard(ctx, G.panelX, y, G.PW, '为什么要先置最大？', [
      { t: `闭合前滑片在最右端 B：R₁ = ${f1(RMAX)} Ω 最大`, col: '#FFD54F' },
      { t: '电流最小 → 保护灯泡和电源，防止电流过大', col: '#A5D6A7' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '记忆口诀', [
      { t: '一上一下接电路，滑片一动电阻变', col: '#7DD3FC' },
      { t: '同上短路、同下定值，滑片不起作用', col: '#FFB74D' },
    ])
  }
  let rt
  if (step === 0) rt = t >= TL0.SUM ? ['变阻器靠改变接入电阻丝的长度来改变电阻', '#66BB6A', true] : ['观察：滑片移动，接入的电阻丝长度怎样变？', '#FFD54F', false]
  else if (step === 1) rt = !ui.on ? ['开关断开：I = 0、U_R = 0（断路）', '#90A4AE', true] : t >= TL1.CONC || ui.manual ? [`A、D 一上一下：R₁ = ${f1(ui.Rr)} Ω，I ≈ ${f2(ui.I)} A`, '#66BB6A', true] : ['观察：闭合瞬间滑片在最右端——阻值最大', '#FFD54F', false]
  else if (step === 2) rt = !ui.on ? ['开关断开：I = 0、U_R = 0（断路）', '#90A4AE', true] : t >= TL2.CONC || ui.manual ? ['滑片左移：R₁ ↓ → I ↑ → 灯泡变亮', '#66BB6A', true] : ['观察：滑片左移时电流表、灯泡怎样变化？', '#FFD54F', false]
  else rt = t >= TL3.CONC ? ['一上一下才有效：R₁ 可变 ｜ 同上短路 ｜ 同下定值', '#66BB6A', true] : ['对比四种接法：哪些能改变电阻？哪些不能？', '#FFD54F', false]
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const hl = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    const names = ['电阻丝', '金属杆', '滑片 P', '四个接线柱']
    return [
      [`认识结构：${hl} / 4${hl ? ' · ' + names[hl - 1] : ''}`, '#FFD54F'],
      [hl >= 4 ? '四个接线柱：上排 C、D ｜ 下排 A、B' : '按顺序认识变阻器的各部分', '#90A4AE'],
    ]
  }
  if (step === 1) {
    const out = []
    if (t >= TL1.HL || ui.manual) out.push([ui.on ? '● 通路 · A、D 一上一下接入' : '○ 断路 · A、D 一上一下接入', '#81C784'])
    else out.push(['先断开开关 · 认识接线柱', '#90A4AE'])
    out.push([`R₁ = ${f1(ui.Rr)} Ω${ui.r >= 0.985 ? '（最大）' : ''}`, '#FFD54F'])
    if (ui.on) {
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`U_R = ${f2(ui.UR)} V`, '#A5D6A7'])
    }
    return out
  }
  if (step === 2) {
    return [
      [ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE'],
      [`R₁ = ${f1(ui.Rr)} Ω`, '#FFD54F'],
      [`I = ${f2(ui.I)} A`, '#7DD3FC'],
      [`亮度 ${ui.pct}%`, '#FFB74D'],
    ]
  }
  return []
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], CHIPS[step])

  /* 底部旁白字幕 */
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci]}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, capMaxW), weight: 700 })

  if (step === 0) {
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    drawStructStage(ctx, G, t, clock)
  } else if (step === 1 || step === 2) {
    const LG = loopGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    drawLoopStage(ctx, G, LG, step, t, ui, clock, flow)
    drawLegend(ctx, G, LG.yB + 42 * LG.s, ui.on)
  } else {
    drawCompare(ctx, G, t)
  }
  if (!L.narrow) drawPanel(ctx, G, step, t, ui)
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render(
    { id: `pal-${type}`, closed: true, showRead: false, f: 0.4 },
    { bright: 0.55, frac: 0.35, I: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function PracticeRheostatScene() {
  const { compact, portrait } = useStageLayout()
  /* 手机横屏藏掉全局「⤢ 全览」浮钮与双指提示（否则压住侧栏脚注 / Tab2 器材栏下端）；桌面不动 */
  useHideMobileFit(compact)
  const sideScrollRef = useRef(null)
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, userSw: null, userR: null, wireColor: '#F44336' })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const dragRef = useRef(false)
  const lastKey = useRef('')
  const builderRef = useRef(null)
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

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
      if (!(s.run && s.paused)) s.clock += dt
      if (s.run && !s.paused) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const ui = stateOf(s.step, s.t, s.userSw, s.userR)
      if (ui.on) s.flow += dt * (26 + 26 * (ui.I / I_MIN))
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
          drawScene(ctx, L, s.step, s.t, ui, s.clock, s.flow)
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding('ok')
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.userSw === null ? 'a' : s.userSw ? 'c' : 'o'}|${s.userR === null ? 'a' : s.userR.toFixed(3)}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) {
        lastKey.current = key
        flushSync(bump)
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
    s.userSw = null
    s.userR = null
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
      builderRef.current?.reset()
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  /* 切步回顶：手机横屏侧栏滚动区矮，上一步停在底部时切步后新步骤首行会被裁掉 */
  useEffect(() => {
    if (sideScrollRef.current) sideScrollRef.current.scrollTop = 0
  }, [step])
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const paused = running && !!s.paused
  const t = s.t
  const ui = stateOf(step, t, s.userSw, s.userR)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.userSw = null
      cur.userR = null
      dragRef.current = false
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：点在开关上 → 手动通断；点在滑片上/滑变上 → 拖动改阻值（▶ 演示 / 切步骤 恢复自动） */
  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step === 0 || cur.step === 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = loopGeom(G)
    const sc = LG.s
    if (Math.abs(dx - LG.swX) <= LG.hSw + 14 * sc && Math.abs(dy - LG.yB) <= 28 * sc) {
      const st = stateOf(cur.step, cur.t, cur.userSw, cur.userR)
      cur.userSw = !st.on
      if (!cur.run) { cur.run = true; cur.t = 0; cur.dinged = false }
      lastKey.current = ''
      bump()
      return
    }
    const onSlider = dx >= LG.bxL - 16 * sc && dx <= LG.bxR + 16 * sc && dy >= LG.yT - 18 * sc && dy <= LG.yBoxBot + 16 * sc
    if (!onSlider) return
    if (e.preventDefault) e.preventDefault()
    try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
    dragRef.current = true
    cur.userR = clamp01((dx - LG.pMin) / (LG.pMax - LG.pMin))
    lastKey.current = ''
    bump()
  }, [])

  const onCanvasMove = useCallback((e) => {
    if (!dragRef.current) return
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 1 && cur.step !== 2) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const G = ecGeom(L)
    const LG = loopGeom(G)
    cur.userR = clamp01((dx - LG.pMin) / (LG.pMax - LG.pMin))
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  // 侧栏 live 卡（3 项，与画布读数同源；手机横屏用短标签）
  let liveItems
  if (step === 0) {
    liveItems = [
      ['总电阻 R₁', `${RMAX} Ω`, GOLD_D, '总阻 R₁'],
      ['允许电流', `${RATED_I} A`, '#1565C0', '允许电流'],
      ['接线柱', '4 个', '#2E7D32', '接线柱'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['接入电阻 R₁', `${f1(ui.Rr)} Ω`, GOLD_D, 'R₁'],
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
      ['R₁ 电压 U_R', `${f2(ui.UR)} V`, ui.on ? '#2E7D32' : '#78909C', '电压 U_R'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['接入电阻 R₁', `${f1(ui.Rr)} Ω`, GOLD_D, 'R₁'],
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
      ['灯泡亮度', `${ui.pct}%`, ui.on ? GOLD_D : '#78909C', '亮度'],
    ]
  } else {
    liveItems = [
      ['一上一下', t >= TL3.R[0] ? `0~${RMAX} Ω 可变` : '—', t >= TL3.R[0] ? '#2E7D32' : '#78909C', '一上一下'],
      ['同上 C、D', t >= TL3.R[2] ? 'R = 0 短路' : '—', t >= TL3.R[2] ? '#C62828' : '#78909C', '同上 C、D'],
      ['同下 A、B', t >= TL3.R[3] ? `${RMAX} Ω 定值` : '—', t >= TL3.R[3] ? GOLD_D : '#78909C', '同下 A、B'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '练习使用滑动变阻器'

  if (tab === 2) {
    /* Tab2：完全保留 BuilderSVG 自由搭建台（1:1 实物器材，保持原样冻结） */
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label={TAB1}
        tab2Label={TAB2}
      >
        <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, width: '100%' }}>
          <BuilderSVG ref={builderRef} wireColor={s.wireColor} />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。滑变要「一上一下」接才起作用；轻点开关通断，双击电表看读数，双击器材删除（电脑可按 Delete）；轻点开关本体就是通断。"
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'accumulator', name: '蓄电池', icon: thumb('accumulator') },
              { type: 'bulb', name: '灯泡', icon: thumb('bulb') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'resistor5', name: '电阻', icon: thumb('resistor5') },
              { type: 'rheostat', name: '滑变', icon: thumb('rheostat') },
              { type: 'ammeter', name: '电流表', icon: thumb('ammeter') },
              { type: 'ammeterA', name: '安培表', icon: thumb('ammeterA') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
            ]}
            wireColor={s.wireColor}
            onPickColor={(color) => { S.current.wireColor = color; bump() }}
            onAdd={(type) => { builderRef.current?.add(type) }}
            onDropAt={(type, clientX, clientY) => { builderRef.current?.addAt(type, clientX, clientY) }}
            hint="点选或拖到桌面加入"
          />
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label={TAB1}
      tab2Label={TAB2}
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
                data-act="primary"
                style={{ ...styles.railBtn, ...styles.railGo, ...((running && !paused) ? styles.busy : null) }}
               
                onClick={primaryFn}
              >
                {done ? '↺ 再演示' : running ? (paused ? '▶ 继续' : '⏸ 暂停') : '▶ 演示'}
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
              data-t={t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={s.run ? '1' : '0'}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div ref={sideScrollRef} style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '练习使用滑动变阻器' : '⚡ 练习使用滑动变阻器 · 一上一下限流接法'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '一上一下 · 闭合前置最大 · 限流接法' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 器材操作</span>}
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
              {liveItems.map(([k, v, color, short]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35, wordBreak: 'break-word' }}>{v}</b>
                </div>
              ))}
            </div>
            {ui.manual && (
              <div style={styles.manualHint}>手动模式：已点击开关 / 拖动滑片（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
          </div>

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '2px 12px 6px' } : null) }}>
            {/* 手机横屏（compact）：顶栏步骤条那一行已经有 ▶ 演示/暂停/再演示，这里不再放第二颗主按钮，
                省下的高度全给上面的滚动区（口径小字缩成一行，完整口径桌面照旧） */}
            {!compact && (
              <button
                type="button"
                data-act="primary"
                style={{ ...styles.primary, ...((running && !paused) ? styles.busy : null) }}
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            )}
            <div
              style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } : null) }}
              title={compact ? footNote : undefined}
            >{footNote}</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 SeriesParallelScene 同一套）          */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#070D1A', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  badge: { fontSize: 11, fontWeight: 700, color: '#6A1B9A', background: '#F3E5F5', borderRadius: 999, padding: '4px 10px', whiteSpace: 'nowrap', flex: '0 0 auto' },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  manualHint: { fontSize: 12, fontWeight: 700, color: '#B26A00', margin: '2px 0 4px' },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}