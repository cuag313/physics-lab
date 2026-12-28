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
import { symBattery, symMeter, symResistor, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'

/**
 * OhmsLawScene — 探究电流与电压、电阻的关系（电学第 4 项，沿用「简单电路 / 串并联 / 练习使用滑动变阻器」暗场模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认器材与接法（电流表串联 · 电压表并联在 R 两端 · 控制变量法）
 *                  → ② 实验一：R = 10 Ω 不变，调滑片改 U（1.60 / 2.00 / 2.40 V）描 I–U 点
 *                  → ③ 实验二：U = 2.40 V 不变，换 R（5 / 10 / 15 Ω）并调滑片把 U 调回 2.40 V，描 I–R 点
 *                  → ④ 结论与易错（I ∝ U · I ∝ 1/R · 欧姆定律 I = U/R）
 *                  画布可点击开关、拖动滑片；步②可点定值电阻换阻值（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材）；本项诊断后改名「灵敏电流计 / 电流表」并补 10 Ω、15 Ω 定值电阻
 */

/* ==================== 口径：全部由 CFG 派生 ==================== */
const E = CFG.VS.V              // 3.0 V
const rIn = CFG.VS.r            // 0.1 Ω
const RMAX = CFG.RHEO_MAX       // 10 Ω（与引擎、Tab2 BuilderSVG 同口径）
const AMM_FS = CFG.AMM_FS       // 0.6 A
const VOLT_FS = CFG.VOLT_FS     // 3.0 V

const R_FIX = 10                        // 实验一：定值电阻 10 Ω 不变
const U_LIST = [1.6, 2.0, 2.4]          // 实验一：三个电压表示数 V
const U_HOLD = 2.4                      // 实验二：保持不变的电压表示数 V
const R_LIST = [5, 10, 15]              // 实验二：三个定值电阻 Ω
const R1_OF = (U, R) => ((E - U) * R) / U - rIn
const R1_A = U_LIST.map((U) => R1_OF(U, R_FIX))       // [8.65, 4.90, 2.40] Ω
const R1_B = R_LIST.map((R) => R1_OF(U_HOLD, R))      // [1.15, 2.40, 3.65] Ω
const rA = R1_A.map((v) => v / RMAX)                  // [0.865, 0.49, 0.24]
const rB = R1_B.map((v) => v / RMAX)                  // [0.115, 0.24, 0.365]
const I_A = U_LIST.map((U) => U / R_FIX)              // [0.16, 0.20, 0.24] A
const I_B = R_LIST.map((R) => U_HOLD / R)             // [0.48, 0.24, 0.16] A
const I_START1 = E / (R_FIX + RMAX + rIn)             // 滑片最右端闭合：0.14925 A
const U_START1 = I_START1 * R_FIX                     // 1.4925 V
const I_START2 = E / (R_LIST[0] + RMAX + rIn)         // 实验二起步（R = 5 Ω，滑片最大）：0.19868 A
const U_START2 = I_START2 * R_LIST[0]                 // 0.9934 V
const I_MAX_FLOW = I_B[0]                             // 0.48 A（流量基准）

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
const DUR = [9.4, 11.2, 13.2, 8.8]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5, 5.8, 7.1], SUM: 8.0 }
const TL1 = { CLOSE: 0.6, CLOSE1: 0.78, LIT0: 0.8, LIT1: 1.2, M: [[1.3, 2.3], [3.4, 4.8], [6.0, 7.4]], P: [2.7, 5.2, 7.8], LINE: 8.6, CONC: 9.6 }
const TL2 = { CLOSE: 0.6, CLOSE1: 0.78, LIT0: 0.8, LIT1: 1.2, M: [[1.3, 2.9], [4.5, 6.0], [7.6, 9.1]], SWAP: [4.0, 7.1], P: [3.3, 6.4, 9.5], CURVE: 10.2, CONC: 11.4 }
const TL3 = { A: 0.8, B: 2.2, C: 3.6, WARN: 5.0, CONC: 6.4 }

const TOP_TITLE = [
  '① 认识器材与接法：电流表串联 · 电压表并联在定值电阻两端',
  '② 实验一：保持 R = 10 Ω 不变，改变 U 看 I 怎样变',
  '③ 实验二：保持 U = 2.40 V 不变，换电阻看 I 怎样变',
  '④ 归纳结论：R 一定 I ∝ U · U 一定 I ∝ 1/R · 欧姆定律',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② R 不变改 U' },
  { short: '③ U 不变改 R' },
  { short: '④ 结论易错' },
]
const CHIPS = [
  [`电池组 ${f2(E)} V`, `滑变 ${RMAX} Ω`, `电阻 ${R_FIX} Ω`, `电流表 ${AMM_FS} A`, `电压表 ${f1(VOLT_FS)} V`],
  ['R = 10 Ω 不变', `E = ${f2(E)} V · r = ${rIn} Ω`, `电流表 ${AMM_FS} A`, `电压表 ${f1(VOLT_FS)} V`],
  ['U = 2.40 V 不变', '电阻 5 / 10 / 15 Ω', `E = ${f2(E)} V · r = ${rIn} Ω`, `滑变 0 ~ ${RMAX} Ω`],
  ['R 一定 → I ∝ U', 'U 一定 → I ∝ 1/R', 'I = U/R'],
]
const EL_NAMES = ['电池组', '开关', '滑动变阻器', '定值电阻 R', '电流表（串联）', '电压表（并联）']

const STEP_CANVAS = [
  [
    '电路：电池组、开关、电流表、滑动变阻器、定值电阻 R 串联成一条回路',
    '电流表串联在电路中，测通过定值电阻 R 的电流 I',
    '电压表并联在定值电阻 R 两端，测 R 两端的电压 U',
    '控制变量法：研究 I 与 U 时保持 R 不变；研究 I 与 R 时保持 U 不变',
  ],
  [
    '保持定值电阻 R = 10 Ω 不变；滑变一上一下接入，闭合开关前滑片移到最右端（阻值最大）',
    '闭合开关，调节滑片使电压表示数为 1.60 V，读出电流表示数 0.16 A',
    '再调滑片：U = 2.00 V → I = 0.20 A；U = 2.40 V → I = 0.24 A',
    'U/I 都等于 10 Ω：R 一定时，通过导体的电流与导体两端的电压成正比（I–U 是过原点的直线）',
  ],
  [
    '保持电压表示数 U = 2.40 V 不变；闭合开关，滑片先在阻值最大处',
    'R = 5 Ω：调节滑片使 U = 2.40 V，读出 I = 0.48 A',
    '换成 10 Ω：U 变大到 ≈ 2.67 V → 调滑片使 U 回到 2.40 V，读出 I = 0.24 A',
    '换成 15 Ω：U ≈ 2.57 V → 调滑片使 U 回到 2.40 V，读出 I = 0.16 A（I·R 恒为 2.40 V）',
  ],
  [
    '实验一：R = 10 Ω 不变 → U/I 恒为 10 Ω → I 与 U 成正比',
    '实验二：U = 2.40 V 不变 → I·R 恒为 2.40 V → I 与 R 成反比',
    '欧姆定律：I = U/R（U = IR，R = U/I；R 由导体本身决定，与 U、I 无关）',
    '易错：忘了控制变量；电流表并联 / 电压表串联；正负接线柱接反；闭合前滑片没放最大处',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '探究通过导体的电流跟导体两端电压、导体电阻的关系：学会用**控制变量法**设计实验（保持 R 不变改 U；保持 U 不变改 R），用**图像**处理数据，归纳出**欧姆定律 I = U/R**。',
  principle: [
    '**① 实验一（R 一定）**：保持定值电阻 R = 10 Ω 不变，移动滑片改变 R 两端的电压 U，测出对应的电流 I，看 I 与 U 成什么关系。',
    '**② 实验二（U 一定）**：保持电压表示数 U = 2.40 V 不变，换用 5 Ω、10 Ω、15 Ω 的定值电阻，每次调节滑片使 U 回到 2.40 V，测出电流 I，看 I 与 R 成什么关系。',
    '**③ 电路**：电池组、开关、电流表、滑动变阻器、定值电阻串联；**电流表串联**测 I，**电压表并联**在定值电阻两端测 U。',
    `**④ 滑动变阻器的两个作用**：保护电路（闭合开关前滑片置阻值最大处）；改变（或保持）定值电阻两端的电压。串联电路中 \`I = E/(R + R₁ + r)\`，\`U = IR\`。`,
    '**⑤ 图像**：I–U 图像是过原点的直线（I ∝ U）；I–R 图像是反比例曲线（I ∝ 1/R）。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、滑动变阻器（${RMAX} Ω 2 A）、定值电阻（10 Ω；换阻值时用 5 Ω / 10 Ω / 15 Ω）、电流表（量程 ${AMM_FS} A）、电压表（量程 ${VOLT_FS} V）、导线若干。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、灯泡、开关、定值电阻 5 Ω / 10 Ω / 15 Ω、滑变（0 ~ 10 Ω）、灵敏电流计、电流表（0.6 A / 3 A）、电压表，自由选取、连线搭建。',
    `**③ 电表规格**：电流表内阻 ${CFG.AMM_R} Ω、电压表内阻 10 MΩ；Tab1 按**理想电表**处理（对读数的影响 < 0.1%）。`,
    `**④ 口径**：全部由引擎 CFG 派生 —— E = ${f2(E)} V、r = ${rIn} Ω、滑变最大 ${RMAX} Ω、电流表 ${AMM_FS} A、电压表 ${VOLT_FS} V。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 6 件器材 —— **电池组 → 开关 → 滑动变阻器 → 定值电阻 R → 电流表 → 电压表**。',
      '看清接法：**电流表串联**在电路中测电流；**电压表并联**在定值电阻 R 两端测电压；滑动变阻器「一上一下」接入。',
      '**控制变量法**：研究 I 与 U 的关系时，保持 R 不变，只改变 U；研究 I 与 R 的关系时，保持 U 不变，只改变 R。',
      '闭合开关前，滑片必须移到**阻值最大处**（最右端 B）以保护电路。',
    ],
    [
      '点「▶ 演示」：保持 **R = 10 Ω 不变**。先断开开关，滑片在最右端 B（R₁ = 10.0 Ω，阻值最大）。',
      `闭合开关：电压表示数 **U ≈ ${f2(U_START1)} V**，电流表示数 **I ≈ ${f2(I_START1)} A**。`,
      '移动滑片：使电压表示数依次为 **1.60 V → 2.00 V → 2.40 V**，读出对应电流 **0.16 A → 0.20 A → 0.24 A**，逐点描入 I–U 图像。',
      '算一算：U/I 分别为 10.0 Ω、10.0 Ω、10.0 Ω —— **R 一定时，I 与 U 成正比**（I–U 图像是过原点的直线）。',
    ],
    [
      `点「▶ 演示」：保持 **U = ${f2(U_HOLD)} V 不变**。先接 R = 5 Ω，滑片置最右端（阻值最大）。`,
      '闭合开关后调滑片使电压表示数为 **2.40 V**，读出 **I = 0.48 A**（I·R = 2.40 V）。',
      '换成 10 Ω：电压表示数变大到 ≈ 2.67 V → 调节滑片使 U **回到 2.40 V**，读出 **I = 0.24 A**。',
      '换成 15 Ω：电压表示数 ≈ 2.57 V → 调滑片使 U 回到 2.40 V，读出 **I = 0.16 A**；I·R 恒为 2.40 V → **U 一定时，I 与 R 成反比**。',
    ],
    [
      '看「实验一」：R = 10 Ω 不变，U 1.60 → 2.40 V，I 0.16 → 0.24 A，U/I 恒为 10 Ω → **I 与 U 成正比**。',
      '看「实验二」：U = 2.40 V 不变，R 5 → 15 Ω，I 0.48 → 0.16 A，I·R 恒为 2.40 V → **I 与 R 成反比**。',
      '合起来：**I = U/R**（欧姆定律）；变形 **U = IR、R = U/I** —— 注意 R 是导体本身的性质，与 U、I 无关。',
      '易错：忘了控制变量（同时改变 U 和 R）；电流表并联 / 电压表串联；正负接线柱接反；闭合开关前滑片没放阻值最大处。',
    ],
  ],
  notes: [
    [
      '**控制变量法**是本节课的核心：每组实验只能改变一个量，其余量保持不变。',
      '**电流表串联**、**电压表并联**在定值电阻两端；电表正负接线柱不能接反（电流从「+」进、「−」出）。',
      '滑动变阻器必须「**一上一下**」接入；闭合开关前把滑片移到阻值最大端。',
    ],
    [
      '实验一必须保持 **R = 10 Ω 不变**，只通过移动滑片改变定值电阻两端的电压 U。',
      `闭合开关前滑片置阻值最大处（最右端 B）：此时 I ≈ ${f2(I_START1)} A、电压表示数 ≈ ${f2(U_START1)} V，最安全。`,
      `量程：电流表 ${AMM_FS} A（本实验最大 0.24 A）、电压表 ${VOLT_FS} V（最大 2.40 V），都在量程内。`,
    ],
    [
      '实验二必须保持 **电压表示数 U = 2.40 V 不变**：每次换电阻后都要调节滑片，直到 U 回到 2.40 V 再读数。',
      '不能换成小灯泡：灯丝的电阻随温度升高而变大，无法保持 R 不变。',
      '换电阻时要**断开开关**；每次闭合前滑片都要回到阻值最大端。',
    ],
    [
      '结论成立的条件：**纯电阻电路**（用定值电阻），且 R 一定时 I 与 U 成正比、U 一定时 I 与 R 成反比。',
      '**R = U/I 只是电阻的量度式**（可以用它测电阻），但电阻 R 由导体本身（材料、长度、横截面积和温度）决定，与 U、I 无关。',
      '易错：表格里不要写“I 与 R 成反比、与 U 成正比”却忘了“R 一定”或“U 一定”的前提。',
    ],
  ],
  conclusion: [
    '实验用**控制变量法**：先保持 R 不变研究 I 与 U；再保持 U 不变研究 I 与 R。电压表并联在 R 两端测 U，电流表串联在电路中测 I，滑动变阻器一上一下接入、闭合前滑片置阻值最大处。',
    'R 一定时（R = 10 Ω）：U = 1.60 → 2.40 V，I = 0.16 → 0.24 A，**U/I 恒为 10.0 Ω** —— 通过导体的电流与导体两端的电压成正比（I–U 图像是过原点的直线，斜率 = 1/R）。',
    'U 一定时（U = 2.40 V）：R = 5 → 15 Ω，I = 0.48 → 0.16 A，**I·R 恒为 2.40 V** —— 通过导体的电流与导体的电阻成反比（I–R 图像是反比例曲线）。',
    '**欧姆定律：I = U/R** —— 通过导体的电流跟导体两端的电压成正比、跟导体的电阻成反比；变形式 U = IR、R = U/I。',
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：R 不变，改变 U', '▶ 演示：U 不变，改变 R', '▶ 演示：归纳结论与易错'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：电池组电动势 E = ${f2(E)} V、内阻 r = ${rIn} Ω（由引擎 CFG 派生，不是理想电源）；滑动变阻器最大阻值 ${RMAX} Ω（与引擎 CFG.RHEO_MAX 及 Tab2 器材一致、允许电流 2 A）；定值电阻 ${R_FIX} Ω 与 5 / 10 / 15 Ω；电流表量程 ${AMM_FS} A、电压表量程 ${VOLT_FS} V，按理想电表处理；导线电阻忽略。I = E/(R + R₁ + r)，U = IR。实验一：R₁ = 8.65 / 4.90 / 2.40 Ω → U = 1.60 / 2.00 / 2.40 V、I = 0.16 / 0.20 / 0.24 A；实验二：U = 2.40 V，R = 5 / 10 / 15 Ω → R₁ = 1.15 / 2.40 / 3.65 Ω、I = 0.48 / 0.24 / 0.16 A。画面可点击开关、拖动滑片、点定值电阻换阻值（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：E=${f2(E)} V · 滑变 0~${RMAX} Ω · R 5/10/15 Ω`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十七章 欧姆定律 · 第 1 节 电流与电压和电阻的关系'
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

/** 回路几何：上横线走滑变（A、D 接入）、右竖线电流表、下横线电池组 + 定值电阻 R + 开关、R 上方（回路内）电压表 */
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
  const hRes = symHalf('resistor', s)
  const battX = xL + loopW * 0.20
  const rxX = xL + loopW * 0.54
  const swX = xL + loopW * 0.84
  const vTier = yB - 44 * s
  const vR = 14 * s
  const vTap = hRes + 12 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return { loopW, loopH, s, xL, xR, yT, yB, midY, RW, bxL, bxR, rodGap, boxH, yBoxTop, yBox, yBoxBot: yBoxTop + boxH, jog, hMet, hBat, hSw, hRes, battX, swX, rxX, vTier, vR, vTap, pMin, pMax }
}

/** 电流路径（红点：电源 + → 定值电阻 R → 开关 → 电流表 A → D → 金属杆 → 滑片 → 有效电阻丝段 → A → 电源 −） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBat, hSw, hRes, battX, swX, rxX, bxL, bxR, jog, yBoxTop, yBox } = LG
  return [
    { x: battX + hBat, y: yB }, { x: rxX - hRes, y: yB }, { x: rxX + hRes, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB }, { x: xR, y: yB },
    { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
function sliderAuto(step, t) {
  const M = step === 1 ? TL1.M : TL2.M
  const T = step === 1 ? rA : rB
  if (t <= M[0][0]) return 1
  for (let i = 0; i < 3; i++) {
    const prev = i === 0 ? 1 : T[i - 1]
    if (t <= M[i][1]) return prev + (T[i] - prev) * smooth((t - M[i][0]) / (M[i][1] - M[i][0]))
  }
  return T[2]
}
function R_auto(step, t) {
  if (step !== 2) return R_FIX
  if (t < TL2.SWAP[0]) return R_LIST[0]
  if (t < TL2.SWAP[1]) return R_LIST[1]
  return R_LIST[2]
}
function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  else if (step === 2) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL2.CLOSE) / (TL2.CLOSE1 - TL2.CLOSE))
  const on = lever >= 0.999
  const r = (step === 1 || step === 2) ? (user.r !== null ? clamp01(user.r) : sliderAuto(step, t)) : 1
  const R = step === 2 ? (user.R !== null ? user.R : R_auto(step, t)) : R_FIX
  const Rr = r * RMAX
  let ramp = 1
  if (on && user.sw === null) {
    if (step === 1) ramp = clamp01((t - TL1.LIT0) / (TL1.LIT1 - TL1.LIT0))
    else if (step === 2) ramp = clamp01((t - TL2.LIT0) / (TL2.LIT1 - TL2.LIT0))
  }
  const I = on ? (E / (R + Rr + rIn)) * ramp : 0
  return { lever, on, r, Rr, R, ramp, I, U: I * R, manual: user.sw !== null || user.r !== null || user.R !== null }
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

/* ==================== 滑动变阻器（暗场物理式，与 practiceRheostat 同一套画法） ==================== */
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

/* ① 认器材：高亮框（顺序：电池组 → 开关 → 滑动变阻器 → 定值电阻 → 电流表 → 电压表） */
function hlBox(LG, i) {
  const { s, yT, yB, midY, xR, bxL, RW, yBoxBot, battX, swX, rxX, vTier, hBat, hSw, hMet, hRes, vR } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 44 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 54 * s] }
  if (i === 2) return { rect: [bxL - 10 * s, yT - 12 * s, RW + 20 * s, yBoxBot + 30 * s - (yT - 12 * s)] }
  if (i === 3) return { rect: [rxX - hRes - 12 * s, yB - 14 * s, (hRes + 12 * s) * 2, 42 * s] }
  if (i === 4) return { circ: [xR, midY, hMet + 9 * s] }
  return { circ: [rxX, vTier, vR + 9 * s] }
}

/* ==================== 舞台（步 ①~③）：电路回路 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx) {
  const { loopW, s, xL, xR, yT, yB, midY, bxL, bxR, yBox, yBoxBot, jog, hMet, hBat, hSw, hRes, battX, swX, rxX, vTier, vR, vTap, pMin, pMax } = LG
  const cx = G.cx
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const gre = on ? '#7CB342' : '#546E7A'
  const ax = pMin + ui.r * (pMax - pMin)

  /* 导线：下边一排（电池 → R → 开关）、右边（电流表）、上边（滑变）、左边 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(rxX - hRes, yB)
  ctx.moveTo(rxX + hRes, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xR, yB); ctx.lineTo(xR, midY + hMet)
  ctx.moveTo(xR, midY - hMet); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(bxR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, yBox); ctx.lineTo(bxL, yBox)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表并联引线：并在定值电阻 R 两端（两个接点 vTap 在 R 两侧） */
  ctx.save()
  ctx.strokeStyle = gre; ctx.lineWidth = 1.5 * s + 0.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(rxX - vTap, yB); ctx.lineTo(rxX - vTap, vTier); ctx.lineTo(rxX - vR, vTier)
  ctx.moveTo(rxX + vTap, yB); ctx.lineTo(rxX + vTap, vTier); ctx.lineTo(rxX + vR, vTier)
  ctx.stroke()
  ctx.fillStyle = gre
  ctx.beginPath(); ctx.arc(rxX - vTap, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(rxX + vTap, yB, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()

  /* 电流方向箭头（红）：下边 → 向右；右边 ↑；上边 ←；左边 ↓ */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + rxX - hRes) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (rxX + hRes + swX - hSw) / 2, yB + 9, 'r', ac, sz)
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

  /* 定值电阻 R（底边） */
  symResistor(ctx, rxX, yB, { scale: s, ink, fill: '#0E1A2E' })
  txt(ctx, `定值电阻 R = ${ui.R} Ω`, rxX, yB + 20 * s, { color: step === 2 ? '#FFD54F' : (on ? '#E6EEF5' : '#90A4AE'), fs: fitFs(ctx, `定值电阻 R = ${ui.R} Ω`, 8.4 * s, loopW * 0.40), weight: 900, align: 'center' })
  if (step === 2) {
    /* 换电阻瞬间的金色闪框 */
    let swT = 0
    if (t >= TL2.SWAP[0] && t < TL2.SWAP[0] + 0.7) swT = TL2.SWAP[0]
    else if (t >= TL2.SWAP[1] && t < TL2.SWAP[1] + 0.7) swT = TL2.SWAP[1]
    if (swT) {
      const a = 1 - (t - swT) / 0.7
      ctx.save()
      ctx.strokeStyle = hexA('#FFD54F', a); ctx.lineWidth = 2.2
      ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 12
      rr(ctx, rxX - hRes - 10 * s, yB - 10 * s, (hRes + 10 * s) * 2, 20 * s, 8); ctx.stroke()
      ctx.restore()
    }
  }

  /* 电压表（回路内，并在 R 两端；说明文字放右侧引线之外，避免压线） */
  symMeter(ctx, rxX, vTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : '#90A4AE', fill: '#0E1A2E' })
  const vTx = rxX + vTap + 8 * s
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

/* ==================== 舞台 ④：结论与易错 ==================== */
function drawSummary(ctx, G, t) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const hA = 82, hB = 82, hC = 64, hWarn = 46, hBan = 30, gap = 8
  const total = hA + hB + hC + hWarn + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const green = '#81C784', blue = '#64B5F6', gold = '#FFD54F', red = '#FF8A80'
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

  /* A：实验一（R 一定） */
  block(hA, aOn, green, '实验一')
  if (aOn) {
    txt(ctx, 'R = 10 Ω 不变，改变 U 看 I', x0 + 74, y + 16, { color: '#ECEFF1', fs: 9.4, weight: 900 })
    const c1 = x0 + W * 0.42, c2 = x0 + W * 0.63, c3 = x0 + W * 0.84
    const cols = [c1, c2, c3]
    txt(ctx, 'U / V', x0 + 14, y + 36, { color: '#90A4AE', fs: 7.8, weight: 800 })
    txt(ctx, 'I / A', x0 + 14, y + 50, { color: '#90A4AE', fs: 7.8, weight: 800 })
    U_LIST.forEach((u, i) => txt(ctx, f2(u), cols[i], y + 36, { color: '#A5D6A7', fs: 9.4, weight: 900, align: 'center', font: MONO }))
    I_A.forEach((v, i) => txt(ctx, f2(v), cols[i], y + 50, { color: '#7DD3FC', fs: 9.4, weight: 900, align: 'center', font: MONO }))
    const note = 'U/I = 10.0 Ω 不变  →  I ∝ U（I–U 过原点直线）'
    txt(ctx, note, x0 + 14, y + 69, { color: green, fs: fitFs(ctx, note, 8.6, W - 28), weight: 900 })
  } else {
    txt(ctx, '观察：R 一定时，改变 U，电流 I 怎样变？', x0 + 74, y + 34, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hA + gap

  /* B：实验二（U 一定） */
  block(hB, bOn, blue, '实验二')
  if (bOn) {
    txt(ctx, 'U = 2.40 V 不变，改变 R 看 I', x0 + 74, y + 16, { color: '#ECEFF1', fs: 9.4, weight: 900 })
    const c1 = x0 + W * 0.42, c2 = x0 + W * 0.63, c3 = x0 + W * 0.84
    const cols = [c1, c2, c3]
    txt(ctx, 'R / Ω', x0 + 14, y + 36, { color: '#90A4AE', fs: 7.8, weight: 800 })
    txt(ctx, 'I / A', x0 + 14, y + 50, { color: '#90A4AE', fs: 7.8, weight: 800 })
    R_LIST.forEach((r, i) => txt(ctx, String(r), cols[i], y + 36, { color: gold, fs: 9.4, weight: 900, align: 'center', font: MONO }))
    I_B.forEach((v, i) => txt(ctx, f2(v), cols[i], y + 50, { color: '#7DD3FC', fs: 9.4, weight: 900, align: 'center', font: MONO }))
    const note = 'I·R = 2.40 V 不变  →  I ∝ 1/R（I–R 是反比例曲线）'
    txt(ctx, note, x0 + 14, y + 69, { color: blue, fs: fitFs(ctx, note, 8.6, W - 28), weight: 900 })
  } else {
    txt(ctx, '观察：U 一定时，换电阻 R，电流 I 怎样变？', x0 + 74, y + 34, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hB + gap

  /* C：欧姆定律 */
  block(hC, cOn, gold, '欧姆定律')
  if (cOn) {
    const fml = 'I = U / R'
    txt(ctx, fml, x0 + W / 2, y + 38, { color: gold, fs: 16, weight: 900, align: 'center', font: MONO })
    const note = 'U = IR　R = U/I（R 由导体本身决定，与 U、I 无关）'
    txt(ctx, note, x0 + W / 2, y + 55, { color: '#CFD8DC', fs: fitFs(ctx, note, 7.6, W - 24), weight: 700, align: 'center' })
  } else {
    txt(ctx, '把两个实验的数据合起来，能得出什么规律？', x0 + 74, y + 34, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hC + gap

  /* 易错 */
  rr(ctx, x0, y, W, hWarn, 10)
  ctx.fillStyle = wOn ? hexA(red, 0.12) : 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = wOn ? hexA(red, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = '易错 1：忘了控制变量 —— 同时改变 U 和 R，说不清 I 随谁变化'
    const l2 = '易错 2：电流表并联 / 电压表串联 · 正负接线柱接反 · 闭合前滑片没放阻值最大处'
    txt(ctx, l1, x0 + 12, y + 16, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.4, W - 24), weight: 900 })
    txt(ctx, l2, x0 + 12, y + 32, { color: red, fs: fitFs(ctx, l2, 8.2, W - 24), weight: 800 })
  } else {
    txt(ctx, '易错辨析：用定值电阻、控制变量、电表接法……', x0 + 12, y + 24, { color: '#607D8B', fs: 8.4, weight: 700 })
  }
  y += hWarn + gap

  /* 横幅 */
  const ban = 'R 一定：I ∝ U ｜ U 一定：I ∝ 1/R ｜ 欧姆定律 I = U/R'
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, x0 + W / 2, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.4, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['实验方法', '控制变量法', gold], ['电流表', '串联', blue], ['电压表', '并联', green]],
      status: k >= 6 ? '✓ 6 件器材认全：电流表串联 · 电压表并联在 R 两端' : `○ 认识器材与接法（${k} / 6）`,
      col: k >= 6 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    const ratio = ui.I > 5e-4 ? ui.U / ui.I : 0
    return {
      tiles: [['电压 U', `${f2(ui.U)} V`, ui.on ? green : grey], ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['U / I', ratio > 0 ? `${f1(ratio)} Ω` : '—', ui.on ? gold : grey]],
      status: ui.on ? '● 通路 · R = 10 Ω 不变，调滑片改变 U' : '○ 开关断开 · 滑片移到最右端（阻值最大）再闭合',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 2) {
    return {
      tiles: [['电阻 R', `${ui.R} Ω`, gold], ['电压 U', `${f2(ui.U)} V`, ui.on ? green : grey], ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey]],
      status: ui.on ? (Math.abs(ui.U - U_HOLD) < 0.005 ? '● 通路 · U = 2.40 V 不变（已调好），读出 I' : '● 通路 · 换电阻后调滑片，使 U 回到 2.40 V') : '○ 开关断开 · 先接 R = 5 Ω，滑片置最大端',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [['实验一', 'I ∝ U', t >= TL3.A ? green : grey], ['实验二', 'I ∝ 1/R', t >= TL3.B ? blue : grey], ['欧姆定律', 'I = U/R', t >= TL3.C ? gold : grey]],
    status: t >= TL3.CONC ? 'R 一定 I∝U ｜ U 一定 I∝1/R ｜ I = U/R' : '正在归纳两个实验……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '探究电流与电压、电阻的关系', x + 12, y + 15, { color: '#ECEFF1', fs: 11.2, weight: 900 })
  const sub = [
    '认识器材与接法：电流表串联 · 电压表并联',
    `实验一：保持 R = ${R_FIX} Ω 不变，改变 U 看 I`,
    `实验二：保持 U = ${f2(U_HOLD)} V 不变，改变 R 看 I`,
    '归纳结论与易错：欧姆定律 I = U/R',
  ][step]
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

function formulaLines(step, t, ui) {
  if (step === 0) {
    return [
      { t: '电路：电池组 → 开关 → 电流表 → 滑变 → 定值电阻 R', col: '#CFD8DC' },
      { t: '电流表串联测 I；电压表并联在定值电阻 R 两端测 U', col: '#7DD3FC' },
      { t: '控制变量法：研究 I–U 时 R 不变；研究 I–R 时 U 不变', col: '#FFD54F' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '保持 R = 10 Ω 不变，改变 R 两端电压 U', col: '#CFD8DC' },
        { t: `滑片置最右端 B：R₁ = ${f1(RMAX)} Ω 最大（保护电路）`, col: '#FFD54F' },
        { t: `闭合后：U = ER/(R + R₁ + r) = 3.0×10/(10 + 10 + 0.1) ≈ ${f2(U_START1)} V`, col: '#7DD3FC', mono: true },
      ]
    }
    return [
      { t: `U = ${f2(ui.U)} V　I = ${f2(ui.I)} A　→　U/I = ${f1(ui.U / ui.I)} Ω`, col: '#A5D6A7', big: true },
      { t: `I = U/R = ${f2(ui.U)} V ÷ ${f1(R_FIX)} Ω = ${f2(ui.I)} A`, col: '#7DD3FC', mono: true },
      { t: `调滑片：接入 R₁ = ${f1(ui.Rr)} Ω → U = ${f2(ui.U)} V`, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '保持 U = 2.40 V 不变（看电压表示数），换不同定值电阻', col: '#CFD8DC' },
        { t: `先接 R = 5 Ω、滑片最右端：I ≈ ${f2(I_START2)} A，U ≈ ${f2(U_START2)} V`, col: '#7DD3FC', mono: true },
        { t: '闭合后调滑片使 U = 2.40 V 再读数；换 R 后要重新把 U 调回', col: '#FFD54F' },
      ]
    }
    return [
      { t: `R = ${ui.R} Ω　U = ${f2(ui.U)} V　I = ${f2(ui.I)} A`, col: '#7DD3FC', big: true },
      { t: `I = U/R = ${f2(ui.U)} V ÷ ${ui.R} Ω = ${f2(ui.I)} A`, col: '#7DD3FC', mono: true },
      { t: `接入 R₁ = ${f1(ui.Rr)} Ω（调滑片使 U 保持 ${f2(U_HOLD)} V）`, col: '#FFD54F', mono: true },
    ]
  }
  return [
    { t: '① R 一定：U/I 恒定 → I 与 U 成正比（过原点直线）', col: '#A5D6A7' },
    { t: '② U 一定：I·R 恒定 → I 与 R 成反比（反比例曲线）', col: '#7DD3FC' },
    { t: '③ 欧姆定律：I = U/R；变形 U = IR、R = U/I', col: '#FFD54F' },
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
  txt(ctx, '控制变量法与电路接法', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['实验一 · R 不变', '改变 U 看 I', '#81C784', step === 1 || step === 3],
    ['实验二 · U 不变', '改变 R 看 I', '#64B5F6', step === 2 || step === 3],
    ['电流表（串联）', '测通过 R 的电流', '#FFD54F', step === 0 || step === 3],
    ['电压表（并联）', '测 R 两端电压', '#FFD54F', step === 0 || step === 3],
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

/* 步 ②③ 的「左图右表」：I–U / I–R 图 + 已测数据 */
function chartCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 98
  darkPanel(ctx, x, y, w, h)
  const isU = step === 1
  const doneLine = isU ? t >= TL1.LINE : t >= TL2.CURVE
  const title = isU
    ? (doneLine ? 'I–U 图像：过原点的直线 → I ∝ U' : `I–U 图像：保持 R = ${R_FIX} Ω 不变`)
    : (doneLine ? 'I–R 图像：反比例曲线 → I ∝ 1/R' : `I–R 图像：保持 U = ${f2(U_HOLD)} V 不变`)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: fitFs(ctx, title, 9.0, w - 22), weight: 900 })

  const px0 = x + 40, px1 = x + 164
  const py0 = y + 28, py1 = y + 72
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 0.9
  ctx.beginPath(); ctx.moveTo(px0, py1); ctx.lineTo(px1, py1); ctx.moveTo(px0, py0); ctx.lineTo(px0, py1); ctx.stroke()
  ctx.restore()

  const xMax = isU ? 3.0 : 16
  const yMax = isU ? 0.30 : 0.50
  const X = (v) => px0 + 2 + (v / xMax) * (px1 - px0 - 6)
  const Y = (v) => py1 - 1 - (v / yMax) * (py1 - py0 - 2)

  /* 规律线（步②的直线 / 步③的反比例曲线） */
  if (doneLine) {
    ctx.save()
    ctx.strokeStyle = isU ? '#81C784' : '#64B5F6'
    ctx.lineWidth = 1.7; ctx.lineJoin = 'round'
    ctx.beginPath()
    if (isU) {
      ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(3.0), Y(0.30))
    } else {
      for (let i = 0; i <= 44; i++) {
        const Rv = 4.8 + ((16 - 4.8) * i) / 44
        const Iv = Math.min(yMax, U_HOLD / Rv)
        if (i === 0) ctx.moveTo(X(Rv), Y(Iv)); else ctx.lineTo(X(Rv), Y(Iv))
      }
    }
    ctx.stroke()
    ctx.restore()
  }

  /* 刻度 */
  const tick = (label, tx, ty) => txt(ctx, label, tx, ty, { color: '#78909C', fs: 6.6, weight: 700, align: 'center' })
  if (isU) {
    tick('0', px0 + 2, py1 + 8.5)
    tick('1.0', X(1), py1 + 8.5)
    tick('2.0', X(2), py1 + 8.5)
    tick('3.0V', X(3.0), py1 + 8.5)
  } else {
    tick('0', px0 + 2, py1 + 8.5)
    tick('5', X(5), py1 + 8.5)
    tick('10', X(10), py1 + 8.5)
    tick('15Ω', X(15), py1 + 8.5)
  }
  txt(ctx, isU ? '0.30A' : '0.50A', px0 - 4, py0 + 1, { color: '#78909C', fs: 6.6, weight: 700, align: 'right' })

  /* 已描点（按 P 时间揭示） */
  const P = isU ? TL1.P : TL2.P
  for (let i = 0; i < 3; i++) {
    if (t < P[i]) continue
    const dx = X(isU ? U_LIST[i] : R_LIST[i])
    const dy = Y(isU ? I_A[i] : I_B[i])
    ctx.save()
    ctx.fillStyle = '#FFD54F'
    ctx.shadowColor = 'rgba(255,213,79,0.85)'; ctx.shadowBlur = 6
    ctx.beginPath(); ctx.arc(dx, dy, 3.0, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
    txt(ctx, String(i + 1), i < 2 ? dx + 6 : dx - 6, dy - 6, { color: '#FFE082', fs: 7.4, weight: 900, align: i < 2 ? 'left' : 'right' })
  }

  /* 当前工作点（通路时才显示） */
  if (ui.on) {
    const wx = X(Math.min(xMax, isU ? ui.U : ui.R))
    const wy = Y(Math.min(yMax, ui.I))
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.strokeStyle = 'rgba(255,213,79,0.45)'; ctx.lineWidth = 0.9
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx, py1); ctx.moveTo(wx, wy); ctx.lineTo(px0, wy); ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = '#FFD54F'
    ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 7
    ctx.beginPath(); ctx.arc(wx, wy, 3.3, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }

  /* 右列：已测数据 */
  const rx0 = x + 180
  txt(ctx, '已测数据', rx0, y + 30, { color: '#90A4AE', fs: 7.2, weight: 900 })
  for (let i = 0; i < 3; i++) {
    const shown = t >= P[i]
    const line = isU ? `${i + 1}. ${f2(U_LIST[i])} V → ${f2(I_A[i])} A` : `${i + 1}. ${R_LIST[i]} Ω → ${f2(I_B[i])} A`
    txt(ctx, shown ? line : `${i + 1}. 待测`, rx0, y + 45 + i * 13.5, { color: shown ? '#FFE082' : '#546E7A', fs: fitFs(ctx, line, 7.3, w - 180 - 10), weight: 800 })
  }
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
    y = chartCard(ctx, G, step, t, ui, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '关键接法', [
      { t: '电流表串联在电路中；电压表并联在定值电阻 R 两端', col: '#7DD3FC' },
      { t: '闭合开关前滑片置阻值最大处（最右端 B）', col: '#FFD54F' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '两个实验的数据', [
      { t: '实验一 R = 10 Ω：U 1.60→2.40 V，I 0.16→0.24 A，U/I = 10 Ω', col: '#A5D6A7' },
      { t: '实验二 U = 2.40 V：R 5→15 Ω，I 0.48→0.16 A，I·R = 2.40 V', col: '#7DD3FC' },
    ])
  }
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['控制变量法：研究 I 与 U 保持 R 不变；研究 I 与 R 保持 U 不变', '#66BB6A', true] : ['观察：电流表、电压表分别接在哪里？', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['开关断开：I = 0、U = 0（断路）', '#90A4AE', true]
    else if (ui.manual || t >= TL1.CONC) rt = [`R 一定：I 与 U 成正比（U/I = ${f1(R_FIX)} Ω 不变）`, '#66BB6A', true]
    else rt = ['观察：调滑片改变 U，电流 I 怎样跟着变？', '#FFD54F', false]
  } else if (step === 2) {
    if (!ui.on) rt = ['开关断开：I = 0、U = 0（断路）', '#90A4AE', true]
    else if (ui.manual) rt = Math.abs(ui.U - U_HOLD) < 0.005 ? ['U 保持 2.40 V：I·R = 2.40 V，I 与 R 成反比', '#66BB6A', true] : [`U = ${f2(ui.U)} V：调节滑片，使电压表示数回到 2.40 V`, '#FFD54F', false]
    else rt = t >= TL2.CONC ? ['U 一定：I 与 R 成反比（I·R = 2.40 V 不变）', '#66BB6A', true] : ['观察：换电阻后调滑片，让电压表示数回到 2.40 V', '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? ['欧姆定律：I = U/R ｜ R 一定 I ∝ U ｜ U 一定 I ∝ 1/R', '#66BB6A', true] : ['归纳两个实验的数据，能得出什么规律？', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 6${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 6 ? '电流表串联 · 电压表并联在 R 两端' : '按顺序认识 6 件器材与接法', '#90A4AE'],
    ]
  }
  if (step === 1) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`R = ${R_FIX} Ω 不变`, '#FFD54F'])
    if (ui.on) {
      out.push([`U = ${f2(ui.U)} V`, '#A5D6A7'])
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
    } else {
      out.push([`R₁ = ${f1(ui.Rr)} Ω（滑片置最大）`, '#FFD54F'])
    }
    return out
  }
  if (step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE'], [`R = ${ui.R} Ω`, '#FFD54F']]
    if (ui.on) {
      out.push([`U = ${f2(ui.U)} V`, Math.abs(ui.U - U_HOLD) < 0.005 ? '#81C784' : '#A5D6A7'])
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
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
    drawLegend(ctx, G, LG.yB + 42 * LG.s, ui.on)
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

export default function OhmsLawScene() {
  const { compact, portrait } = useStageLayout()
  /* 手机横屏藏掉全局「⤢ 全览」浮钮与双指提示（否则压住侧栏脚注 / Tab2 器材栏下端）；桌面不动 */
  useHideMobileFit(compact)
  const sideScrollRef = useRef(null)
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, sw: null, r: null, R: null, wireColor: '#F44336' })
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${s.R === null ? 'a' : s.R}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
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
    s.R = null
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
  const ratio = ui.I > 5e-4 ? ui.U / ui.I : 0

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.sw = null
      cur.r = null
      cur.R = null
      dragRef.current = false
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：开关 → 手动通断；滑变 → 拖动改 r；步 ② 点定值电阻 → 5 / 10 / 15 Ω 循环（▶ 演示 / 切步 恢复自动） */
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
    if (cur.step === 2 && Math.abs(dx - LG.rxX) <= LG.hRes + 14 * sc && Math.abs(dy - LG.yB) <= 24 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      const idx = R_LIST.indexOf(st.R)
      cur.R = R_LIST[(idx + 1) % R_LIST.length]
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
      ['实验方法', compact ? '控制变量' : '控制变量法', GOLD_D, '方法'],
      ['电流表', '串联', '#1565C0', '电流表'],
      ['电压表', '并联', '#2E7D32', '电压表'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', '电压 U'],
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
      ['U / I', ratio > 0 ? `${f1(ratio)} Ω` : '—', ui.on ? GOLD_D : '#78909C', 'U/I'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['电阻 R', `${ui.R} Ω`, GOLD_D, '电阻 R'],
      ['电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', '电压 U'],
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
    ]
  } else {
    liveItems = [
      ['实验一', 'I ∝ U', t >= TL3.A ? '#2E7D32' : '#78909C', '实验一'],
      ['实验二', 'I ∝ 1/R', t >= TL3.B ? '#1565C0' : '#78909C', '实验二'],
      ['欧姆定律', 'I = U/R', t >= TL3.C ? GOLD_D : '#78909C', '欧姆定律'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '探究电流与电压、电阻的关系'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物器材）。本项诊断修复：器材名改正（灵敏电流计 / 电流表）+ 补 10 Ω、15 Ω 定值电阻 */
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
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。电流表（接 0.6A 柱）串联在电路中，电压表（接 3V 柱）并联在定值电阻两端，滑变「一上一下」接入；轻点开关通断，双击电表看读数。换用 5Ω / 10Ω / 15Ω 定值电阻并调节滑变，使电压表示数保持不变。"
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'accumulator', name: '蓄电池', icon: thumb('accumulator') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'resistor5', name: '电阻 5Ω', icon: thumb('resistor5') },
              { type: 'resistor10', name: '电阻 10Ω', icon: thumb('resistor10') },
              { type: 'resistor15', name: '电阻 15Ω', icon: thumb('resistor15') },
              { type: 'rheostat', name: '滑变', icon: thumb('rheostat') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
              { type: 'ammeter', name: '灵敏电流计', icon: thumb('ammeter') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
              { type: 'bulb', name: '灯泡', icon: thumb('bulb') },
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '探究电流与电压、电阻的关系' : '⚡ 探究电流与电压、电阻的关系 · 控制变量法'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '控制变量法 · 先控变量再描点' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 规律探究</span>}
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
              <div style={styles.manualHint}>手动模式：已点击开关 / 拖动滑片 / 换电阻（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 PracticeRheostatScene 同一套）          */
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