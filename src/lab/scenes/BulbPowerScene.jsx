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
import { symBattery, symMeter, symBulb, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'
import { BULB, BULB_RATED, bulbR, solveSeries, measurePoints, litGrade } from './bulbPowerModel.js'

/**
 * BulbPowerScene — 伏安法测小灯泡电功率（电学第 7 项，沿用「伏安法测定值电阻」暗场模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认器材与接法（电流表串联 · 电压表并联在小灯泡两端 · 原理 P = UI）
 *                  → ② 闭合开关，滑片从阻值最大处调起，使电压表示数为额定电压 2.50 V，测额定功率 P额 = 0.75 W
 *                  → ③ 改变电压，再测 2.0 V（较暗）与 2.8 V（偏亮）两组实际功率（0.57 W / 0.86 W）
 *                  → ④ 数据处理与结论：三次功率不同、灯丝电阻随温度升高而变大 → 不能求平均 → 易错
 *                  画布可点击开关、拖动滑片；手动交互不劫持自动演示（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材）；本项按「Tab2 开工体检」6 条：
 *                  器材栏正名「小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计」+ hint 落到本课操作（0.6A 柱 / 3V 柱 / 滑片最大 / P = UI / 不能求平均）
 */

/* ==================== 口径：电源/电表/滑变由 CFG 派生；小灯泡取 2.5 V 0.3 A 非线性灯丝模型 ==================== */
const E = CFG.VS.V              // 3.0 V
const rIn = CFG.VS.r            // 0.1 Ω
const RMAX = CFG.RHEO_MAX       // 10 Ω（与引擎、Tab2 BuilderSVG 同口径）
const AMM_FS = CFG.AMM_FS       // 0.6 A
const VOLT_FS = CFG.VOLT_FS     // 3.0 V

const UN = BULB.UN              // 2.5 V 额定电压
const PN = BULB_RATED.P         // 0.7498 W → 0.75 W 额定功率
const IN = BULB_RATED.I         // 0.2999 A → 0.30 A 额定电流

/* 三个测量点（额定 2.5 V → 低于额定 2.0 V → 高于额定 2.8 V）：全部由电路方程反解 R₁ 再回代自洽 */
const POINTS = measurePoints(CFG)
const U_LIST = POINTS.map((p) => p.U)
const I_LIST = POINTS.map((p) => p.I)
const P_LIST = POINTS.map((p) => p.P)
const R_LIST = POINTS.map((p) => p.R)
const R1_LIST = POINTS.map((p) => p.R1)
const rT = POINTS.map((p) => p.r)          // 滑片位置（0 = 最左 R₁ = 0，1 = 最右 R₁ = RHEO_MAX）
const LIT_LIST = POINTS.map((p) => p.lit)

/* 保护位：滑片在最右端（R₁ = RMAX）闭合开关时的初始工作点 */
const START = solveSeries(CFG, RMAX)
const U_START = START.U        // 0.7564 V
const I_START = START.I        // 0.2219 A
const P_START = START.P        // 0.1679 W
const I_MAX_FLOW = solveSeries(CFG, 0).I   // 0.3131 A（流量基准：R₁ = 0 时电流最大）

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

function posLabel(r) {
  if (r >= 0.985) return '滑片在最右端 B（阻值最大）'
  if (r <= 0.015) return '滑片在最左端 A（阻值为 0）'
  return `滑片位置：距 A 端 ${Math.round(r * 100)}%`
}

/* ==================== 时间轴 ==================== */
const DUR = [9.6, 11.4, 12.6, 9.6]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5, 5.8, 7.1], SUM: 8.0 }
const TL1 = { CLOSE: 0.6, CLOSE1: 0.78, LIT0: 0.8, LIT1: 1.2, M: [[1.6, 5.2]], P: [5.5], CONC: 8.6 }
const TL2 = { CLOSE: 0.6, CLOSE1: 0.78, LIT0: 0.8, LIT1: 1.2, M: [[1.4, 3.6], [4.6, 7.0]], P: [3.9, 7.3], CONC: 10.2 }
const TL3 = { A: 0.8, B: 2.4, C: 4.0, WARN: 5.6, CONC: 7.2 }

const TOP_TITLE = [
  '① 认识器材与接法：电流表串联 · 电压表并联在小灯泡两端',
  '② 闭合开关，调到额定电压：测小灯泡的额定功率 P额 = U额·I额',
  '③ 改变电压，测实际功率：电压不同，功率不同，亮度不同',
  '④ 数据处理与结论：三次功率为什么不能求平均？',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 测额定' },
  { short: '③ 测实际' },
  { short: '④ 不能平均' },
]
const CHIPS = [
  ['电池组 3.00 V', '滑变 10 Ω', '小灯泡 2.5 V 0.30 A', '电流表 0.6 A', '电压表 3.0 V'],
  [`额定电压 U额 = ${f2(UN)} V`, `额定电流 I额 = ${f2(IN)} A`, `P额 = U额·I额 = ${f2(PN)} W`],
  ['每测一组：P = U·I', '电压不同 → 功率不同', `小灯泡 ${f1(UN)} V ${f2(IN)} A`],
  ['P = U·I', `P额 = ${f2(PN)} W（${f2(UN)} V 时）`, '三次功率不能求平均'],
]
const EL_NAMES = ['电池组', '开关', '滑动变阻器', '小灯泡', '电流表（串联）', '电压表（并联）']

const STEP_CANVAS = [
  [
    '电路：电池组、开关、电流表、滑动变阻器、小灯泡串联成一条回路',
    '电流表串联在电路中，测通过小灯泡的电流 I；电压表并联在灯泡两端，测灯泡两端的电压 U',
    `小灯泡铭牌「${f1(UN)} V ${f2(IN)} A」：额定电压 ${f1(UN)} V，额定电流 ${f2(IN)} A → 额定功率 P额 = U额·I额 = ${f2(PN)} W`,
    '滑动变阻器一上一下接入：保护电路（闭合前滑片置阻值最大处），并改变灯泡两端的电压和电流，实现多次测量',
  ],
  [
    '闭合开关前，滑片移到最右端 B（阻值最大，接入电阻 R₁ = 10.0 Ω），保护小灯泡',
    `闭合开关：此时 U ≈ ${f2(U_START)} V、I ≈ ${f2(I_START)} A，灯泡很暗（${litGrade(P_START)}）——电流最小，最安全`,
    `向左移动滑片，使电压表示数为额定电压 ${f2(UN)} V，读出电流表示数 ${f2(IN)} A`,
    `额定功率：P额 = U额·I额 = ${f2(UN)} V × ${f2(IN)} A = ${f2(PN)} W（此时灯泡正常发光）`,
  ],
  [
    '继续移动滑片，改变小灯泡两端的电压，再测两组，并观察灯泡亮度',
    `第 2 组：U = ${f2(U_LIST[1])} V，I = ${f2(I_LIST[1])} A → P = U·I = ${f2(P_LIST[1])} W（${LIT_LIST[1]}）`,
    `第 3 组：U = ${f2(U_LIST[2])} V，I = ${f2(I_LIST[2])} A → P = U·I = ${f2(P_LIST[2])} W（${LIT_LIST[2]}，超过额定电压）`,
    '三次功率各不相同：实际功率随电压而变，灯泡亮度也随之改变',
  ],
  [
    `数据记录表：3 组 U、I，逐次算出 P = U·I：${f2(P_LIST[1])} W / ${f2(PN)} W / ${f2(P_LIST[2])} W`,
    `三次功率不能求平均：它们对应三种不同的电压（三种状态），不是同一个量；平均值 ${f2((P_LIST[0] + P_LIST[1] + P_LIST[2]) / 3)} W 没有物理意义`,
    `额定功率只有一个：P额 = ${f2(PN)} W（只在额定电压 ${f2(UN)} V 下才是）`,
    `灯丝电阻随温度升高而变大：R = U/I 由 ${f2(R_LIST[1])} Ω 变到 ${f2(R_LIST[2])} Ω —— 灯越亮、灯丝越热、电阻越大`,
  ],
]

/* ==================== 文案（六栏） ==================== */
const P_MEAN = (P_LIST[0] + P_LIST[1] + P_LIST[2]) / 3

const LESSON = {
  purpose: `用**电压表**和**电流表**测小灯泡的**额定功率**和**实际功率**，学会 $P = UI$，理解「**额定**」与「**实际**」的区别。`,
  principle: [
    `**① 原理**：\`P = U·I\` —— 用电压表测小灯泡两端电压 U，用电流表测通过它的电流 I，相乘得到功率。`,
    `**② 额定功率**：小灯泡铭牌「${f1(UN)} V ${f2(IN)} A」—— 在**额定电压** ${f1(UN)} V 下正常发光，\`P额 = U额·I额 = ${f2(UN)} × ${f2(IN)} = ${f2(PN)} W\`。`,
    '**③ 实际功率**：电压不是额定值时，`P = U·I` 算的是**实际功率**；`P实` 随 U 变，灯泡亮度也随 `P实` 变。',
    `**④ 不能求平均**：三次功率对应三种不同电压（三种状态），不是同一个量 → **不能求平均值**；额定功率只有一个。`,
    `**⑤ 灯丝电阻在变**：电压越高灯越亮、灯丝越热，电阻越大（本实验 R = U/I 由 ${f2(R_LIST[1])} Ω 变到 ${f2(R_LIST[2])} Ω），所以 R 也不能求平均。`,
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、滑动变阻器（${RMAX} Ω 2 A）、小灯泡（${f1(UN)} V ${f2(IN)} A）、电流表（量程 ${AMM_FS} A）、电压表（量程 ${f1(VOLT_FS)} V）、导线若干。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、小灯泡、开关、电阻 5Ω、滑变（0 ~ 10 Ω）、灵敏电流计、电流表（0.6 A / 3 A）、电压表，自由选取、连线搭建。',
    `**③ 电表规格**：电流表内阻 ${CFG.AMM_R} Ω、电压表内阻 10 MΩ；Tab1 按**理想电表**处理（对读数影响 < 0.1%）。`,
    `**④ 口径**：电源 / 电表 / 滑变由引擎 CFG 派生（E = ${f2(E)} V、r = ${rIn} Ω、滑变最大 ${RMAX} Ω、电流表 ${AMM_FS} A、电压表 ${VOLT_FS} V）；小灯泡用 ${f1(UN)} V ${f2(IN)} A 非线性灯丝模型（灯丝电阻随电压升高而变大）。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 6 件器材 —— **电池组 → 开关 → 滑动变阻器 → 小灯泡 → 电流表 → 电压表**。',
      '看清接法：**电流表串联**在电路中测电流 I；**电压表并联**在小灯泡两端测电压 U；滑动变阻器「一上一下」接入。',
      `认清铭牌：小灯泡「**${f1(UN)} V ${f2(IN)} A**」→ 额定功率 **P额 = ${f2(UN)} V × ${f2(IN)} A = ${f2(PN)} W**。`,
      '闭合开关前，滑片必须移到**阻值最大处**（最右端 B）以保护小灯泡。',
    ],
    [
      '点「▶ 演示」：滑片在最右端 B（R₁ = 10.0 Ω），闭合开关 —— 此时灯泡很暗（保护位）。',
      `此时读数约 **U ≈ ${f2(U_START)} V、I ≈ ${f2(I_START)} A**，灯泡很暗：电流最小，最安全。`,
      `向左移动滑片，使电压表示数为**额定电压 ${f2(UN)} V**，读出电流表示数 **${f2(IN)} A**（灯泡正常发光）。`,
      `算一算：**P额 = U额·I额 = ${f2(UN)} V × ${f2(IN)} A = ${f2(PN)} W**，这一组就是额定功率。`,
    ],
    [
      '点「▶ 演示」：继续移动滑片，改变小灯泡两端的电压，再测两组，并观察亮度。',
      `第 2 组：**U = ${f2(U_LIST[1])} V → I = ${f2(I_LIST[1])} A** → P实 = U·I = **${f2(P_LIST[1])} W**（比额定暗）。`,
      `第 3 组：**U = ${f2(U_LIST[2])} V → I = ${f2(I_LIST[2])} A** → P实 = U·I = **${f2(P_LIST[2])} W**（比额定亮，已超额定电压）。`,
      `三次功率 **${f2(P_LIST[1])} W / ${f2(P_LIST[0])} W / ${f2(P_LIST[2])} W** 各不相同 —— 实际功率随电压而变，亮度也随实际功率变。`,
    ],
    [
      `看数据记录表：三组 U 不同 → 三组 P 不同（${f2(P_LIST[1])} / ${f2(PN)} / ${f2(P_LIST[2])} W），**不能求平均**。`,
      `**额定功率只有一个**：P额 = ${f2(PN)} W，只在额定电压 ${f2(UN)} V 下才是；其它电压下算的都是**实际功率**。`,
      `灯丝电阻随温度升高而变大：R = U/I 由 ${f2(R_LIST[1])} Ω → ${f2(R_LIST[0])} Ω → ${f2(R_LIST[2])} Ω，也不能求平均。`,
      '易错：把三次功率求平均当额定功率；闭合前滑片没放阻值最大处；电压超过额定电压太多会烧坏灯丝。',
    ],
  ],
  notes: [
    [
      '**电流表串联**测电流、**电压表并联**在小灯泡两端测电压；电表正负接线柱不能接反（电流「+」进「−」出）。',
      '滑动变阻器必须「**一上一下**」接入；闭合开关前把滑片移到阻值最大端。',
      '连线、改线时开关必须**断开**；量程先大后小，可用**试触法**选量程。',
    ],
    [
      '闭合开关前滑片置阻值最大处（最右端 B）：此时 I ≈ 0.22 A、U ≈ 0.76 V，电流最小、灯泡最安全。',
      `量程：电流表 ${AMM_FS} A（本组 ${f2(I_LIST[0])} A）、电压表 ${VOLT_FS} V（本组 ${f2(U_LIST[0])} V），都在量程内。`,
      `额定电压必须调到 **${f2(UN)} V** 再读数：此时算出的才是额定功率 P额 = ${f2(PN)} W。`,
    ],
    [
      '电压不要超过额定值太多：本组最高 2.80 V 只是短时观察，长时间超压会烧坏灯丝。',
      '每测一组都用**这一组的 U 和这一组的 I** 相乘；电压变化后灯泡亮度、电流会跟着变，稳定后再读数。',
      '读数时视线正对刻度盘，**估读到分度值的下一位**，并带上单位；灯泡发光时会烫手，别摸。',
    ],
    [
      '**三次功率不能求平均**：它们对应不同电压下的不同状态；求平均既不等于额定功率，也没有物理意义。',
      '**灯丝电阻不能求平均**：灯丝电阻随温度升高而变大；求平均电阻没有意义（只有定值电阻才求平均）。',
      '易错：把 P额 当成固定不变（实际功率随 U 变）；忘记「P = UI」中 U、I 必须是同一组的读数。',
    ],
  ],
  conclusion: [
    '伏安法测电功率：**电流表串联**测 I、**电压表并联**在灯泡两端测 U；滑动变阻器保护电路并改变灯泡两端电压，实现多次测量。',
    `额定电压 ${f2(UN)} V 下：I = ${f2(IN)} A → **P额 = U额·I额 = ${f2(PN)} W**（正常发光）。`,
    `实际功率随电压变：U = ${f2(U_LIST[1])} V → **${f2(P_LIST[1])} W**（${LIT_LIST[1]}）；U = ${f2(U_LIST[2])} V → **${f2(P_LIST[2])} W**（${LIT_LIST[2]}）。`,
    `三次功率不同，**不能求平均**；额定功率只有一个（${f2(PN)} W）；灯丝电阻随温度升高而变大（${f2(R_LIST[1])} → ${f2(R_LIST[2])} Ω），也不能求平均。`,
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：调到额定电压，测额定功率', '▶ 演示：改变电压，测实际功率', '▶ 演示：数据处理，为什么不能求平均'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：电池组电动势 E = ${f2(E)} V、内阻 r = ${rIn} Ω（由引擎 CFG 派生）；滑动变阻器最大阻值 ${RMAX} Ω（与引擎 CFG.RHEO_MAX 及 Tab2 器材一致、允许电流 2 A）；小灯泡 ${f1(UN)} V ${f2(IN)} A（P额 = ${f2(PN)} W），灯丝电阻随电压（温度）升高而变大：R(U) = 4.20·U^0.748 Ω（U = ${f2(UN)} V 时 ${f2(R_LIST[0])} Ω）；电流表量程 ${AMM_FS} A、电压表量程 ${VOLT_FS} V，按理想电表处理；导线电阻忽略。I = U/R(U)、E = U + I·(R₁ + r)，二分法自洽求解。三个测量点：R₁ = ${f1(R1_LIST[0])} / ${f1(R1_LIST[1])} / ${f1(R1_LIST[2])} Ω → U = ${f2(U_LIST[0])} / ${f2(U_LIST[1])} / ${f2(U_LIST[2])} V、I = ${f2(I_LIST[0])} / ${f2(I_LIST[1])} / ${f2(I_LIST[2])} A → P = U·I = ${f2(P_LIST[0])} / ${f2(P_LIST[1])} / ${f2(P_LIST[2])} W；起始保护位（滑片最右 r = 1）：U ≈ ${f2(U_START)} V、I ≈ ${f2(I_START)} A。画面可点击开关、拖动滑片（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：小灯泡 ${f1(UN)} V ${f2(IN)} A · E=${f2(E)} V`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十八章 电功率 · 第 3 节 测量小灯泡的电功率'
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

/** 回路几何：上横线走滑变（A、D 接入）、右竖线电流表、下横线电池组 + 小灯泡 + 开关、灯泡上方（回路内）电压表 */
function loopGeom(G) {
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 34
  const availH = availBot - availTop
  let loopW = Math.min(G.stageW - 12, 340)
  let s = 1, loopH = 1
  for (; loopW >= 210; loopW -= 6) {
    s = Math.max(0.72, Math.min(1.08, loopW / 320))
    loopH = Math.round(loopW * 0.46)
    if (loopH + 92 * s <= availH) break
  }
  const span = loopH + 92 * s
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 30 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2, xR = G.cx + loopW / 2
  const midY = (yT + yB) / 2
  const RW = 116 * s
  const bxL = G.cx - RW / 2, bxR = G.cx + RW / 2
  const rodGap = 22 * s
  const boxH = 17 * s
  const yBoxTop = yT + rodGap
  const yBox = yBoxTop + boxH / 2
  const jog = bxL - 12 * s
  const hMet = symHalf('meter', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const hBulb = symHalf('bulb', s)
  const battX = xL + loopW * 0.20
  const bulbX = xL + loopW * 0.54
  const swX = xL + loopW * 0.84
  const vTier = yB - 44 * s
  const vR = 14 * s
  const vTap = hBulb + 12 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return { loopW, loopH, s, xL, xR, yT, yB, midY, RW, bxL, bxR, rodGap, boxH, yBoxTop, yBox, yBoxBot: yBoxTop + boxH, jog, hMet, hBat, hSw, hBulb, battX, swX, bulbX, vTier, vR, vTap, pMin, pMax }
}

/** 电流路径（红点：电源 + → 小灯泡 → 开关 → 电流表 A → D → 金属杆 → 滑片 → 有效电阻丝段 → A → 电源 −） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBat, hSw, hBulb, battX, swX, bulbX, bxL, bxR, jog, yBoxTop, yBox } = LG
  return [
    { x: battX + hBat, y: yB }, { x: bulbX - hBulb, y: yB }, { x: bulbX + hBulb, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB }, { x: xR, y: yB },
    { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
/** 滑片位置（0 = 最左 A 端，1 = 最右 B 端）：步② 1 → rT[0]（额定 2.5 V）；步③ rT[0] → rT[1]（2.0 V）→ rT[2]（2.8 V） */
function sliderAuto(step, t) {
  if (step === 1) {
    const M = TL1.M[0]
    return 1 + (rT[0] - 1) * smooth((t - M[0]) / (M[1] - M[0]))
  }
  if (step === 2) {
    const M = TL2.M
    if (t <= M[0][0]) return rT[0]
    if (t <= M[0][1]) return rT[0] + (rT[1] - rT[0]) * smooth((t - M[0][0]) / (M[0][1] - M[0][0]))
    if (t <= M[1][0]) return rT[1]
    if (t <= M[1][1]) return rT[1] + (rT[2] - rT[1]) * smooth((t - M[1][0]) / (M[1][1] - M[1][0]))
    return rT[2]
  }
  return 1
}
function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  else if (step === 2) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL2.CLOSE) / (TL2.CLOSE1 - TL2.CLOSE))
  const on = lever >= 0.999
  const r = (step === 1 || step === 2) ? (user.r !== null ? clamp01(user.r) : sliderAuto(step, t)) : 1
  const Rr = r * RMAX
  let ramp = 1
  if (on && user.sw === null) {
    if (step === 1) ramp = clamp01((t - TL1.LIT0) / (TL1.LIT1 - TL1.LIT0))
    else if (step === 2) ramp = clamp01((t - TL2.LIT0) / (TL2.LIT1 - TL2.LIT0))
  }
  const sol = on ? solveSeries(CFG, Rr) : { U: 0, I: 0, P: 0 }
  const U = sol.U * ramp
  const I = sol.I * ramp
  const P = U * I
  return { lever, on, r, Rr, ramp, U, I, P, Rb: on ? bulbR(U) : 0, manual: user.sw !== null || user.r !== null }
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
    const w = ctx.measureText(c).width + 13
    if (x + w > maxX) break
    rr(ctx, x, y, w, 19, 9.5)
    ctx.fillStyle = 'rgba(255,255,255,0.08)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'
    ctx.lineWidth = 0.8
    ctx.stroke()
    txt(ctx, c, x + w / 2, y + 10, { color: '#CFD8DC', fs: 8.8, weight: 800, align: 'center' })
    x += w + 4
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

/* ==================== 滑动变阻器（暗场物理式，与 practiceRheostat / voltAmpereResistor 同一套画法） ==================== */
function drawStageRheo(ctx, LG, ui, hl, clock) {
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

/* ① 认器材：高亮框（顺序：电池组 → 开关 → 滑动变阻器 → 小灯泡 → 电流表 → 电压表） */
function hlBox(LG, i) {
  const { s, yT, yB, midY, xR, bxL, RW, yBoxBot, battX, swX, bulbX, vTier, hBat, hSw, hMet, hBulb, vR } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 44 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 54 * s] }
  if (i === 2) return { rect: [bxL - 10 * s, yT - 12 * s, RW + 20 * s, yBoxBot + 30 * s - (yT - 12 * s)] }
  if (i === 3) return { rect: [bulbX - hBulb - 12 * s, yB - 14 * s, (hBulb + 12 * s) * 2, 42 * s] }
  if (i === 4) return { circ: [xR, midY, hMet + 9 * s] }
  return { circ: [bulbX, vTier, vR + 9 * s] }
}

/* ==================== 舞台（步 ①~③）：电路回路 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx) {
  const { loopW, s, xL, xR, yT, yB, midY, bxL, bxR, yBox, yBoxBot, jog, hMet, hBat, hSw, hBulb, battX, swX, bulbX, vTier, vR, vTap, pMin, pMax } = LG
  const cx = G.cx
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const gre = on ? '#7CB342' : '#546E7A'
  const ax = pMin + ui.r * (pMax - pMin)
  const br = Math.min(1.35, ui.P / PN)            // 亮度 = 实际功率 / 额定功率
  const lit = on && ui.P > 0.005

  /* 导线：下边一排（电池 → 小灯泡 → 开关）、右边（电流表）、上边（滑变）、左边 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(bulbX - hBulb, yB)
  ctx.moveTo(bulbX + hBulb, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xR, yB); ctx.lineTo(xR, midY + hMet)
  ctx.moveTo(xR, midY - hMet); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(bxR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, yBox); ctx.lineTo(bxL, yBox)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表并联引线：并在小灯泡两端（两个接点 vTap 在灯泡两侧） */
  ctx.save()
  ctx.strokeStyle = gre; ctx.lineWidth = 1.5 * s + 0.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(bulbX - vTap, yB); ctx.lineTo(bulbX - vTap, vTier); ctx.lineTo(bulbX - vR, vTier)
  ctx.moveTo(bulbX + vTap, yB); ctx.lineTo(bulbX + vTap, vTier); ctx.lineTo(bulbX + vR, vTier)
  ctx.stroke()
  ctx.fillStyle = gre
  ctx.beginPath(); ctx.arc(bulbX - vTap, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(bulbX + vTap, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  /* 灯泡光晕（先画光晕，符号压在上面；亮度随实际功率 P / P额） */
  if (lit && br > 0.01) {
    const rGlow = (22 + 30 * br) * s
    const g = ctx.createRadialGradient(bulbX, yB, 1.5 * s, bulbX, yB, rGlow)
    g.addColorStop(0, `rgba(255,241,190,${Math.min(0.88, 0.28 + 0.52 * br).toFixed(3)})`)
    g.addColorStop(0.42, `rgba(255,201,92,${Math.min(0.5, 0.08 + 0.3 * br).toFixed(3)})`)
    g.addColorStop(1, 'rgba(255,190,70,0)')
    ctx.save()
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(bulbX, yB, rGlow, 0, Math.PI * 2); ctx.fill()
    /* 灯丝白热核心（接近 / 超过额定时更亮） */
    if (br > 0.55) {
      const core = (9 + 9 * Math.min(1.35, br)) * s
      const g2 = ctx.createRadialGradient(bulbX, yB, 0, bulbX, yB, core)
      g2.addColorStop(0, `rgba(255,255,244,${Math.min(0.95, 0.28 + 0.55 * br).toFixed(3)})`)
      g2.addColorStop(1, 'rgba(255,236,170,0)')
      ctx.fillStyle = g2
      ctx.beginPath(); ctx.arc(bulbX, yB, core, 0, Math.PI * 2); ctx.fill()
    }
    ctx.restore()
  }

  /* 电流方向箭头（红）：下边 → 向右；右边 ↑；上边 ←；左边 ↓ */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + bulbX - hBulb) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (bulbX + hBulb + swX - hSw) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (swX + hSw + xR) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, xR + 9, (midY + hMet + yB) / 2, 'u', ac, sz)
    arrowHead(ctx, xR + 9, (yT + midY - hMet) / 2, 'u', ac, sz)
    arrowHead(ctx, (bxR + xR) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, (xL + jog) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, xL - 9, (yT + yB) / 2, 'd', ac, sz)
  }

  /* 流动点：红 = 电流，黄 = 自由电子（反向） */
  if (on) {
    const pts = pathPoints(LG, ax)
    dotsAlong(ctx, pts, { gap: 23, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95 })
    dotsAlong(ctx, pts, { gap: 29, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: true })
  }

  /* 电流表（右竖边，串联；文字放表左侧，避开右侧导线） */
  symMeter(ctx, xR, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, '电流表 A', xR - hMet - 6 * s, midY - 8.5 * s, { color: '#90A4AE', fs: fitFs(ctx, '电流表 A', 7.6 * s, loopW * 0.34), weight: 800, align: 'right' })
  txt(ctx, `I = ${f2(ui.I)} A`, xR - hMet - 6 * s, midY + 6.5 * s, { color: on ? '#7DD3FC' : '#607D8B', fs: fitFs(ctx, `I = ${f2(ui.I)} A`, 9.4 * s, loopW * 0.34, MONO, 900), weight: 900, align: 'right', font: MONO })

  /* 小灯泡（底边）：⊗ 符号（发光时圆内叠暖色） */
  symBulb(ctx, bulbX, yB, {
    scale: s,
    ink: on ? (br > 1.1 ? '#FFB74D' : '#FFE082') : '#90A4AE',
    fill: lit ? hexA('#FFC44D', Math.min(0.85, 0.18 + 0.62 * br)) : '#0E1A2E',
  })
  const bulbLab = `小灯泡 ${f1(UN)} V ${f2(IN)} A`
  txt(ctx, bulbLab, bulbX, yB + 20 * s, { color: on ? '#E6EEF5' : '#90A4AE', fs: fitFs(ctx, bulbLab, 8.4 * s, loopW * 0.40), weight: 900, align: 'center' })
  const pTxt = on ? `P = ${f2(ui.P)} W · ${litGrade(ui.P, PN)}` : 'P = 0.00 W · 不发光'
  const pCol = !on ? '#607D8B' : br > 1.1 ? '#FF8A80' : br > 0.9 ? '#A5D6A7' : br > 0.35 ? '#FFD54F' : '#90A4AE'
  txt(ctx, pTxt, bulbX, yB + 32 * s, { color: pCol, fs: fitFs(ctx, pTxt, 8.2 * s, loopW * 0.46, MONO, 900), weight: 900, align: 'center', font: MONO })

  /* 电压表（回路内，并在灯泡两端；说明文字放右侧引线之外，避免压线） */
  symMeter(ctx, bulbX, vTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : '#90A4AE', fill: '#0E1A2E' })
  const vTx = bulbX + vTap + 8 * s
  const vMaxW = Math.max(40, (xR - hMet - 8 * s) - vTx)
  txt(ctx, '电压表 V', vTx, vTier - 7 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: fitFs(ctx, '电压表 V', 7.8 * s, vMaxW), weight: 800 })
  txt(ctx, `U = ${f2(ui.U)} V`, vTx, vTier + 7.5 * s, { color: on ? '#FFD54F' : '#607D8B', fs: fitFs(ctx, `U = ${f2(ui.U)} V`, 9.4 * s, vMaxW, MONO, 900), weight: 900, font: MONO })

  /* 电池组 + 开关（底边） */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  txt(ctx, `电池组 E = ${f2(E)} V`, battX, yB + 20 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 E = ${f2(E)} V`, 7.8 * s, loopW * 0.30), weight: 800, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 20 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.8 * s, weight: 800, align: 'center' })

  /* 滑动变阻器（上边） */
  drawStageRheo(ctx, LG, ui, 1, clock)
  txt(ctx, `接入电阻 R₁ = ${f1(ui.Rr)} Ω`, cx, yBoxBot + 12.5 * s, { color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, `接入电阻 R₁ = ${f1(ui.Rr)} Ω`, 9.0 * s, loopW * 0.52), weight: 900, align: 'center' })
  txt(ctx, posLabel(ui.r), cx, yBoxBot + 24.5 * s, { color: '#90A4AE', fs: fitFs(ctx, posLabel(ui.r), 7.6 * s, loopW * 0.60), weight: 700, align: 'center' })

  /* ① 认器材：依次高亮 */
  if (hlIdx >= 0) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4.2)
    ctx.save()
    ctx.strokeStyle = hexA('#FFD54F', 0.5 + 0.45 * pulse)
    ctx.lineWidth = 1.9
    ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 11
    const box = hlBox(LG, hlIdx)
    if (box.rect) { rr(ctx, box.rect[0], box.rect[1], box.rect[2], box.rect[3], 10); ctx.stroke() }
    else { ctx.beginPath(); ctx.arc(box.circ[0], box.circ[1], box.circ[2], 0, Math.PI * 2); ctx.stroke() }
    ctx.restore()
  }
}

/* ==================== 舞台 ④：数据处理与结论 ==================== */
function drawSummary(ctx, G, t) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const hA = 96, hB = 92, hC = 84, hWarn = 52, hBan = 36, gap = 10
  const total = hA + hB + hC + hWarn + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const green = '#81C784', blue = '#64B5F6', gold = '#FFD54F', red = '#FF8A80', orange = '#FFB74D'
  const aOn = t >= TL3.A, bOn = t >= TL3.B, cOn = t >= TL3.C, wOn = t >= TL3.WARN, conOn = t >= TL3.CONC

  const block = (h, on, col, badge) => {
    rr(ctx, x0, y, W, h, 10)
    ctx.fillStyle = on ? hexA(col, 0.10) : 'rgba(255,255,255,0.03)'; ctx.fill()
    ctx.strokeStyle = on ? hexA(col, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
    const bw = 56
    rr(ctx, x0 + 10, y + 7, bw, 17, 8.5)
    ctx.fillStyle = on ? hexA(col, 0.22) : 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = on ? hexA(col, 0.8) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, badge, x0 + 10 + bw / 2, y + 16, { color: on ? col : '#607D8B', fs: 8.4, weight: 900, align: 'center' })
  }

  /* A：数据记录表（3 组 U、I、P、亮度） */
  block(hA, aOn, green, '数据记录')
  if (aOn) {
    const head = `小灯泡 ${f1(UN)} V ${f2(IN)} A（P额 = ${f2(PN)} W）：3 组 U、I，逐次算 P = U·I`
    txt(ctx, head, x0 + 74, y + 16, { color: '#ECEFF1', fs: fitFs(ctx, head, 9.0, W - 84), weight: 900 })
    const c1 = x0 + W * 0.36, c2 = x0 + W * 0.52, c3 = x0 + W * 0.68, c4 = x0 + W * 0.87
    txt(ctx, '次数', x0 + 26, y + 36, { color: '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    txt(ctx, 'U / V', c1, y + 36, { color: '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    txt(ctx, 'I / A', c2, y + 36, { color: '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    txt(ctx, 'P = U·I / W', c3, y + 36, { color: '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    txt(ctx, '亮度', c4, y + 36, { color: '#90A4AE', fs: 7.6, weight: 800, align: 'center' })
    for (let i = 0; i < 3; i++) {
      const yy = y + 54 + i * 15
      const over = P_LIST[i] / PN > 1.1
      txt(ctx, String(i + 1), x0 + 26, yy, { color: '#CFD8DC', fs: 9.2, weight: 800, align: 'center' })
      txt(ctx, f2(U_LIST[i]), c1, yy, { color: '#A5D6A7', fs: 9.4, weight: 900, align: 'center', font: MONO })
      txt(ctx, f2(I_LIST[i]), c2, yy, { color: '#7DD3FC', fs: 9.4, weight: 900, align: 'center', font: MONO })
      txt(ctx, f2(P_LIST[i]), c3, yy, { color: i === 0 ? gold : over ? red : orange, fs: 9.4, weight: 900, align: 'center', font: MONO })
      txt(ctx, LIT_LIST[i], c4, yy, { color: i === 0 ? '#A5D6A7' : over ? red : '#FFD54F', fs: 8.4, weight: 800, align: 'center' })
    }
  } else {
    txt(ctx, '把每次测得的 U、I 记入表格，逐次算出 P = U·I', x0 + 74, y + 36, { color: '#607D8B', fs: 8.8, weight: 700 })
  }
  y += hA + gap

  /* B：不能求平均（公式放徽标下一行，避免与「不能平均」徽标重叠） */
  block(hB, bOn, blue, '不能平均')
  if (bOn) {
    const fml = `P̄ = (${f2(P_LIST[1])} + ${f2(P_LIST[0])} + ${f2(P_LIST[2])}) / 3 = ${f2(P_MEAN)} W ✗ 不能求平均！`
    txt(ctx, fml, x0 + 14, y + 38, { color: '#FF8A80', fs: fitFs(ctx, fml, 11.2, W - 28, MONO, 900), weight: 900, font: MONO })
    const l1 = '三次功率对应三种不同的电压（三种状态）—— 平均值既不等于额定功率，也没有物理意义'
    txt(ctx, l1, x0 + 14, y + 58, { color: '#ECEFF1', fs: fitFs(ctx, l1, 8.6, W - 28), weight: 800 })
    const l2 = `额定功率只有一个：P额 = ${f2(PN)} W（只在额定电压 ${f2(UN)} V 下才是）`
    txt(ctx, l2, x0 + 14, y + 77, { color: gold, fs: fitFs(ctx, l2, 8.8, W - 28), weight: 900 })
  } else {
    txt(ctx, '思考：三次功率各不相同 —— 能不能像测电阻那样求平均值？', x0 + 74, y + 36, { color: '#607D8B', fs: 8.8, weight: 700 })
  }
  y += hB + gap

  /* C：灯丝电阻变化 */
  block(hC, cOn, orange, '灯丝电阻')
  if (cOn) {
    const l1 = `灯丝电阻随温度升高而变大：R = U/I = ${f2(R_LIST[1])} → ${f2(R_LIST[0])} → ${f2(R_LIST[2])} Ω`
    const l2 = 'U 越大 → 灯越亮 → 灯丝越热 → R 越大：三次 R 不同，所以 R 也不能求平均'
    txt(ctx, l1, x0 + 14, y + 43, { color: '#FFE0B2', fs: fitFs(ctx, l1, 9.0, W - 28), weight: 800 })
    txt(ctx, l2, x0 + 14, y + 65, { color: '#CFD8DC', fs: fitFs(ctx, l2, 8.4, W - 28), weight: 700 })
  } else {
    txt(ctx, '思考：三次的灯丝电阻 R = U/I 一样吗？为什么？', x0 + 74, y + 40, { color: '#607D8B', fs: 8.8, weight: 700 })
  }
  y += hC + gap

  /* 易错 */
  rr(ctx, x0, y, W, hWarn, 10)
  ctx.fillStyle = wOn ? hexA(red, 0.12) : 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = wOn ? hexA(red, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = `易错 1：把三次功率求平均当作额定功率 —— 额定功率只有在额定电压 ${f2(UN)} V 下才是`
    const l2 = '易错 2：闭合前滑片没放阻值最大处 · 电流表并联 / 电压表串联 · 电压超额定太多会烧灯丝'
    txt(ctx, l1, x0 + 12, y + 19, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.8, W - 24), weight: 900 })
    txt(ctx, l2, x0 + 12, y + 38, { color: red, fs: fitFs(ctx, l2, 8.4, W - 24), weight: 800 })
  } else {
    txt(ctx, '易错辨析：三次功率能求平均吗？额定功率在什么电压下才有？……', x0 + 12, y + 27, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hWarn + gap

  /* 横幅 */
  const ban = `P = U·I ｜ 额定功率 P额 = ${f2(PN)} W（${f2(UN)} V 时）｜ 实际功率随 U 变，不能求平均`
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, x0 + W / 2, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.2, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
/** 已记录组数（按时间轴揭示）：步② 0~1 组；步③ 1~3 组（第 1 组在步②已记录） */
function recCount(step, t) {
  if (step === 1) return t >= TL1.P[0] ? 1 : 0
  if (step === 2) return 1 + (t >= TL2.P[0] ? 1 : 0) + (t >= TL2.P[1] ? 1 : 0)
  return 3
}
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['实验原理', 'P = U·I', gold], ['电流表', '串联', blue], ['电压表', '并联', green]],
      status: k >= 6 ? '✓ 6 件器材认全：伏安法测电功率 P = U·I' : `○ 认识器材与接法（${k} / 6）`,
      col: k >= 6 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1 || step === 2) {
    const nRec = recCount(step, t)
    const lit = litGrade(ui.P, PN)
    let status
    if (!ui.on) status = step === 1 ? '○ 开关断开 · 滑片移到最右端（阻值最大）再闭合' : '○ 开关断开 · 闭合后调滑片，改变灯泡两端电压'
    else if (ui.manual) status = `● 通路 · 手动读数：P = U·I = ${f2(ui.P)} W（${lit}）`
    else if (step === 1) {
      status = nRec >= 1
        ? `● 通路 · 额定电压 ${f2(UN)} V：I = ${f2(IN)} A → P额 = ${f2(PN)} W`
        : '● 通路 · 移动滑片，让电压表示数达到 2.50 V（额定电压）'
    } else {
      status = nRec >= 3
        ? '● 通路 · 3 组测完：三次功率不同，不能求平均'
        : `● 通路 · 已记录 ${nRec} / 3 组（${lit}）`
    }
    return {
      tiles: [['电压 U', `${f2(ui.U)} V`, ui.on ? green : grey], ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['功率 P', `${f2(ui.P)} W`, ui.on ? gold : grey]],
      status,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [['测量次数', t >= TL3.A ? '3 组' : '—', t >= TL3.A ? green : grey], ['额定功率', t >= TL3.B ? `${f2(PN)} W` : '—', t >= TL3.B ? gold : grey], ['能否平均', t >= TL3.B ? '不能' : '—', t >= TL3.B ? '#FF8A80' : grey]],
    status: t >= TL3.CONC ? '三次功率不同 → 不能求平均 ｜ 额定功率只有一个' : '正在处理数据……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '伏安法测小灯泡电功率', x + 12, y + 15, { color: '#ECEFF1', fs: 11.2, weight: 900 })
  const sub = [
    '认识器材与接法：电流表串联 · 电压表并联',
    `调到额定电压 ${f2(UN)} V，测额定功率 P额`,
    '改变电压，测实际功率并观察亮度',
    '数据处理：三次功率为什么不能求平均',
  ][step]
  txt(ctx, sub, x + 12, y + 32, { color: '#90A4AE', fs: fitFs(ctx, sub, 8.0, w - 72), weight: 700 })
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

function formulaLines(step, t, ui) {
  if (step === 0) {
    return [
      { t: '电路：电池组 → 开关 → 电流表 → 滑变 → 小灯泡', col: '#CFD8DC' },
      { t: '电流表串联测 I；电压表并联在灯泡两端测 U', col: '#7DD3FC' },
      { t: `原理：P = U·I（额定功率 P额 = ${f2(UN)} V × ${f2(IN)} A = ${f2(PN)} W）`, col: '#FFD54F' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '闭合开关前，滑片移到最右端 B（阻值最大）', col: '#CFD8DC' },
        { t: `此时 R₁ = ${f1(RMAX)} Ω：U ≈ ${f2(U_START)} V　I ≈ ${f2(I_START)} A`, col: '#7DD3FC', mono: true },
        { t: `P ≈ ${f2(P_START)} W（${litGrade(P_START)}）—— 电流最小，最安全`, col: '#FFD54F', mono: true },
      ]
    }
    return [
      { t: `U = ${f2(ui.U)} V　I = ${f2(ui.I)} A　→　P = U·I = ${f2(ui.P)} W`, col: '#A5D6A7', big: true },
      { t: `P = U·I = ${f2(ui.U)} V × ${f2(ui.I)} A = ${f2(ui.P)} W（${litGrade(ui.P, PN)}）`, col: '#7DD3FC', mono: true },
      { t: `接入 R₁ = ${f1(ui.Rr)} Ω（滑片越往左，U、I 越大）`, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '继续移动滑片，改变灯泡两端的电压 U 和电流 I', col: '#CFD8DC' },
        { t: '每测一组：读出 U、I，用 P = U·I 算出实际功率', col: '#7DD3FC' },
        { t: '比较三组功率与灯泡亮度', col: '#FFD54F' },
      ]
    }
    return [
      { t: `U = ${f2(ui.U)} V　I = ${f2(ui.I)} A　→　P = U·I = ${f2(ui.P)} W`, col: '#A5D6A7', big: true },
      { t: `P = U·I = ${f2(ui.U)} V × ${f2(ui.I)} A = ${f2(ui.P)} W（${litGrade(ui.P, PN)}）`, col: '#7DD3FC', mono: true },
      { t: `接入 R₁ = ${f1(ui.Rr)} Ω（滑片越往右 U 越小、灯越暗）`, col: '#FFD54F', mono: true },
    ]
  }
  return [
    { t: `① 每次 P = U·I：三次 ${f2(P_LIST[1])} / ${f2(P_LIST[0])} / ${f2(P_LIST[2])} W 各不相同`, col: '#A5D6A7' },
    { t: `② 额定功率只有一个：P额 = ${f2(PN)} W（${f2(UN)} V 时）`, col: '#7DD3FC' },
    { t: '③ 灯丝电阻随温度升高而变大，也不能求平均', col: '#FFD54F' },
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

function methodCard(ctx, G, step, y) {
  const x = G.panelX, w = G.PW, h = 84
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '伏安法测电功率的四个要点', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['电流表串联', '测通过灯泡的电流 I', '#FFD54F', step === 0 || step === 3],
    ['电压表并联', '测灯泡两端电压 U', '#FFD54F', step === 0 || step === 3],
    ['滑动变阻器', '保护电路 · 调 U 测多组', '#81C784', step === 1 || step === 2],
    ['不能求平均', '三次 P 对应不同状态', '#64B5F6', step === 2 || step === 3],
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

/* 步 ②③ 的「数据记录表」：3 组 U、I、P、亮度逐行揭示（不能求平均） */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 104
  darkPanel(ctx, x, y, w, h)
  const P2 = TL2.P
  const shownRow = (i) => (step === 1 ? (i === 0 && t >= TL1.P[0]) : (i === 0 ? true : t >= P2[i - 1]))
  const nRec = recCount(step, t)
  const manualRow = ui.manual && ui.on ? nRec : -1
  const title = step === 1
    ? `数据记录表：第 1 组（额定）${nRec >= 1 ? '已记录' : manualRow === 0 ? '手动读数' : '待记录'}`
    : (nRec >= 3 ? '数据记录表：3 组数据（三次功率不同）' : `数据记录表：已记录 ${nRec} / 3 组${manualRow >= 0 ? ' · 手动读数' : ''}`)
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 9.2, w - 22), weight: 900 })

  const cN = x + 24, cU = x + 72, cI = x + 132, cP = x + 192, cL = x + 256
  txt(ctx, '次', cN, y + 33.5, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  txt(ctx, 'U / V', cU, y + 33.5, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 33.5, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  txt(ctx, 'P = U·I / W', cP, y + 33.5, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  txt(ctx, '亮度', cL, y + 33.5, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 39.5); ctx.lineTo(x + w - 11, y + 39.5); ctx.stroke(); ctx.restore()

  for (let i = 0; i < 3; i++) {
    const yy = y + 53.5 + i * 13.5
    const rec = shownRow(i)
    const live = !rec && i === manualRow
    const on = rec || live
    const uV = rec ? U_LIST[i] : live ? ui.U : 0
    const iV = rec ? I_LIST[i] : live ? ui.I : 0
    const pV = rec ? P_LIST[i] : live ? ui.P : 0
    const gV = rec ? LIT_LIST[i] : live ? litGrade(ui.P, PN) : ''
    const over = pV / PN > 1.1
    if (on) { rr(ctx, x + 11, yy - 9.2, w - 22, 12, 4); ctx.fillStyle = live ? 'rgba(129,199,132,0.12)' : 'rgba(255,213,79,0.07)'; ctx.fill() }
    txt(ctx, live ? '手' : String(i + 1), cN, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.8, weight: 800, align: 'center' })
    txt(ctx, on ? f2(uV) : '—', cU, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(iV) : '—', cI, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(pV) : '—', cP, yy, { color: on ? (over ? '#FF8A80' : '#FFD54F') : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? gV : '—', cL, yy, { color: on ? (rec && i === 0 ? '#A5D6A7' : over ? '#FF8A80' : '#FFD54F') : '#546E7A', fs: 7.8, weight: 800, align: 'center' })
  }
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 83.5); ctx.lineTo(x + w - 11, y + 83.5); ctx.stroke(); ctx.restore()
  const foot = step === 2 && nRec >= 3
    ? `三次功率不同 → 不能求平均（额定 P额 = ${f2(PN)} W）`
    : `每组都用这一组的 U × I：P = U·I（不能求平均）`
  txt(ctx, foot, x + w / 2, y + 96, { color: step === 2 && nRec >= 3 ? '#FF8A80' : '#90A4AE', fs: fitFs(ctx, foot, 8.2, w - 22), weight: 900, align: 'center' })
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
  y = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', formulaLines(step, t, ui))
  y = methodCard(ctx, G, step, y)
  if (step === 1 || step === 2) {
    y = tableCard(ctx, G, step, t, ui, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '关键接法', [
      { t: '电流表串联在电路中；电压表并联在小灯泡两端（用 3 V 档）', col: '#7DD3FC' },
      { t: '闭合开关前滑片置阻值最大处（最右端 B）保护灯泡', col: '#FFD54F' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '本实验的关键数据', [
      { t: `三组：U ${f2(U_LIST[0])} / ${f2(U_LIST[1])} / ${f2(U_LIST[2])} V → P ${f2(P_LIST[0])} / ${f2(P_LIST[1])} / ${f2(P_LIST[2])} W`, col: '#A5D6A7' },
      { t: `额定 P额 = ${f2(PN)} W（${f2(UN)} V）；灯丝电阻 ${f2(R_LIST[1])} → ${f2(R_LIST[2])} Ω 随温度升高`, col: '#7DD3FC' },
    ])
  }
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['伏安法测电功率：P = U·I · 电流表串联测 I · 电压表并联测 U', '#66BB6A', true] : ['观察：电流表、电压表分别接在哪里？滑片起什么作用？', '#FFD54F', false]
  } else if (step === 1) {
    const lit = litGrade(ui.P, PN)
    if (!ui.on) rt = ['开关断开：I = 0、U = 0（断路）', '#90A4AE', true]
    else if (ui.manual) rt = [`手动读数：P = U·I = ${f2(ui.P)} W · ${lit}`, '#66BB6A', true]
    else if (t >= TL1.CONC) rt = [`P额 = U额·I额 = ${f2(UN)} V × ${f2(IN)} A = ${f2(PN)} W（额定功率）`, '#66BB6A', true]
    else rt = [`观察：移动滑片，使电压表示数达到 ${f2(UN)} V（额定电压）`, '#FFD54F', false]
  } else if (step === 2) {
    const lit = litGrade(ui.P, PN)
    if (!ui.on) rt = ['开关断开：I = 0、U = 0（断路）', '#90A4AE', true]
    else if (ui.manual) rt = [`手动读数：P = U·I = ${f2(ui.P)} W · ${lit}`, '#66BB6A', true]
    else if (t >= TL2.CONC) rt = [`P 随 U 变：${f2(P_LIST[1])} / ${f2(P_LIST[0])} / ${f2(P_LIST[2])} W —— 三次不同，不能求平均`, '#66BB6A', true]
    else rt = ['观察：改变电压，比较三次灯泡亮度与功率', '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? [`P = U·I ｜ 额定 P额 = ${f2(PN)} W（${f2(UN)} V）｜ 三次功率不同不能求平均`, '#66BB6A', true] : ['处理数据：算 P → 能不能求平均 → 灯丝电阻变化', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 6${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 6 ? '电流表串联 · 电压表并联在小灯泡两端' : '按顺序认识 6 件器材与接法', '#90A4AE'],
    ]
  }
  if (step === 1 || step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`小灯泡 ${f1(UN)} V ${f2(IN)} A`, '#FFD54F'])
    if (ui.on) {
      out.push([`U = ${f2(ui.U)} V`, '#A5D6A7'])
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`P = ${f2(ui.P)} W`, ui.P / PN > 1.1 ? '#FF8A80' : '#FFD54F'])
    } else {
      out.push([`R₁ = ${f1(ui.Rr)} Ω（滑片置最大）`, '#FFD54F'])
    }
    return out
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

  if (step === 3) {
    drawSummary(ctx, G, t)
  } else {
    const LG = loopGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
    drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx)
    drawLegend(ctx, G, LG.yB + 47 * LG.s, ui.on)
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

export default function BulbPowerScene() {
  const { compact, portrait } = useStageLayout()
  /* 手机横屏藏掉全局「⤢ 全览」浮钮与双指提示（否则压住侧栏脚注 / Tab2 器材栏下端）；桌面不动 */
  useHideMobileFit(compact)
  const sideScrollRef = useRef(null)
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, sw: null, r: null, wireColor: '#F44336' })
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
      const ui = stateOf(s.step, s.t, s)
      if (ui.on) s.flow += dt * (20 + 30 * (ui.I / I_MAX_FLOW))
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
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
    s.sw = null
    s.r = null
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
  const ui = stateOf(step, t, s)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.sw = null
      cur.r = null
      dragRef.current = false
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：开关 → 手动通断；滑变 → 拖动改 r（▶ 演示 / 切步 恢复自动） */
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
      const st = stateOf(cur.step, cur.t, cur)
      cur.sw = !st.on
      lastKey.current = ''
      bump()
      return
    }
    const onSlider = dx >= LG.bxL - 16 * sc && dx <= LG.bxR + 16 * sc && dy >= LG.yT - 18 * sc && dy <= LG.yBoxBot + 16 * sc
    if (!onSlider) return
    if (e.preventDefault) e.preventDefault()
    try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
    dragRef.current = true
    cur.r = clamp01((dx - LG.pMin) / (LG.pMax - LG.pMin))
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
    cur.r = clamp01((dx - LG.pMin) / (LG.pMax - LG.pMin))
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  /* 侧栏 live 卡（3 项，与画布读数同源；手机横屏用短标签） */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['实验原理', 'P = U·I', GOLD_D, '原理'],
      ['电流表', '串联', '#1565C0', '电流表'],
      ['电压表', '并联', '#2E7D32', '电压表'],
    ]
  } else if (step === 1 || step === 2) {
    liveItems = [
      ['电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', 'U'],
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['功率 P', `${f2(ui.P)} W`, ui.on ? GOLD_D : '#78909C', 'P'],
    ]
  } else {
    liveItems = [
      ['测量次数', t >= TL3.A ? '3 组' : '—', t >= TL3.A ? '#2E7D32' : '#78909C', '次数'],
      ['额定功率', t >= TL3.B ? `${f2(PN)} W` : '—', t >= TL3.B ? GOLD_D : '#78909C', 'P额'],
      ['能否平均', t >= TL3.B ? '不能' : '—', t >= TL3.B ? '#C62828' : '#78909C', '平均'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '伏安法测小灯泡电功率'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物器材）。按「Tab2 开工体检」6 条：器材栏正名（小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计）+ hint 落到本课操作 */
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
          <BuilderSVG ref={builderRef} wireColor={s.wireColor} bulbPreset="2v5" />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。电流表（接 0.6A 柱）串联在电路中，电压表（接 3V 柱）并联在小灯泡两端，滑变「一上一下」接入；闭合开关前把滑片移到阻值最大处，轻点开关通断，拖滑片改变灯泡两端电压，双击电表看读数，双击器材删除（电脑可按 Delete）；轻点开关本体就是通断。每调一次电压读一组 U、I，用 P = U·I 算功率并比较亮度——不同电压下功率不同，不能求平均。"
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'accumulator', name: '蓄电池', icon: thumb('accumulator') },
              { type: 'bulb', name: '小灯泡', icon: thumb('bulb') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'resistor5', name: '电阻 5Ω', icon: thumb('resistor5') },
              { type: 'rheostat', name: '滑变', icon: thumb('rheostat') },
              { type: 'ammeter', name: '灵敏电流计', icon: thumb('ammeter') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '伏安法测小灯泡电功率' : '⚡ 伏安法测小灯泡电功率 · 额定功率'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'P = U·I · 三次功率不能求平均' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 测量实验</span>}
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
/* 样式（全幅场景画布 + 加宽侧栏，与 VoltAmpereResistorScene 同一套）       */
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