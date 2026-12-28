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
import { symBattery, symMeter, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'
import { JOULE, CV, HEAT_T, currentAt, riseRatio, measureRuns } from './jouleLawModel.js'

/**
 * JouleLawScene — 探究焦耳定律（电学第 8 项，沿用「伏安法测小灯泡电功率」暗场模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认器材与接法（两瓶串联 ⇒ I、t 相同，只有 R 不同；转换法看温度计）
 *                  → ② 同 I、同 t 比 R：0.20 A 通电 300 s，瓶②（10 Ω）升温是瓶①（5 Ω）的 2 倍 ⇒ Q ∝ R
 *                  → ③ 同 R、同 t 比 I：同一个瓶①，0.12 A → 1.0 ℃、0.20 A → 2.8 ℃，2.76 倍 ≈ (1.66)² ⇒ Q ∝ I²
 *                  → ④ 数据处理与结论：Q = I²Rt、三条控制变量结论、易错（温度 ≠ 热量）
 *                  画布可点击开关、拖动滑片；手动交互不劫持自动演示（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材）；本项按「Tab2 开工体检」6 条：
 *                  器材栏正名「小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计」+ 焦耳演示器口径写明（A/B 5Ω·10Ω）
 *                  + hint 落到本课操作；管式 jouleTube 暂不进器材栏（共享件未接管其热量积分，见 tab2.md）
 */

/* ==================== 口径：电源/电表/滑变/两组发热电阻全部取 CFG ==================== */
const E = CFG.VS.V                 // 3.0 V
const rIn = CFG.VS.r               // 0.1 Ω
const RMAX = CFG.RHEO_MAX          // 10 Ω
const AMM_FS = CFG.AMM_FS          // 0.6 A
const RA = CFG.JOULE_SET_A         // 5 Ω（瓶① A 组）
const RB = CFG.JOULE_SET_B         // 10 Ω（瓶② B 组）

const RUNS = measureRuns(CFG)
const GUARD = RUNS.guard           // 滑片最右（Rr = 10 Ω）300 s
const MAIN = RUNS.main             // 滑片最左（Rr = 0）300 s
const IR = RUNS.iRatio             // 0.1985 / 0.1195 ≈ 1.66
const ISQ = RUNS.iSq               // 2.76

const T0 = JOULE.T0                 // 20 ℃
const TMAX = JOULE.T_MAX            // 60 ℃ 安全上限
const CVV = CV                      // 21 J/℃
const HEAT = HEAT_T                 // 演示通电 300 s
const SPEED = HEAT_T / 4            // 画面 1 s = 通电 75 s（300 s ↔ 4 s，1:75 快放）

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const f0 = (v) => v.toFixed(0)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

function posLabel(r) {
  if (r >= 0.985) return '滑片在最右端 B（阻值最大 10 Ω）'
  if (r <= 0.015) return '滑片在最左端 A（接入阻值 0）'
  return `滑片位置：距 A 端 ${Math.round(r * 100)}%`
}

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.2, 14.0, 9.8]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5, 5.8, 7.0], SUM: 7.8 }
const TL1 = { M: [0.4, 1.4], CLOSE: 1.8, CLOSE1: 1.96, T0: 2.0, T1: 6.0, P: 6.2, CONC: 7.4 }
const TL2 = {
  SWAP: 0.4, CLOSE: 0.9, CLOSE1: 1.06, T0: 1.1, T1: 5.1, P1: 5.3,
  OFF: 5.7, SWAP2: 6.0, M: [6.3, 7.1], CLOSE2: 7.4, CLOSE2_1: 7.56,
  T2: 7.6, T3: 11.6, P2: 11.8, CONC: 12.6,
}
const TL3 = { A: 0.8, B: 2.4, C: 4.0, WARN: 5.6, CONC: 7.2 }

const TOP_TITLE = [
  '① 认识器材与接法：两瓶串联，电流相同、通电时间相同，只有电阻不同',
  '② 同电流、同时间，比电阻：瓶②升温是瓶①的 2 倍 —— Q ∝ R',
  `③ 同电阻、同时间，比电流：升温 ${f1(GUARD.dT1)} ℃ → ${f1(MAIN.dT1)} ℃ —— Q ∝ I²`,
  '④ 数据处理与结论：Q = I²Rt，三条控制变量结论与易错',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 比电阻' },
  { short: '③ 比电流' },
  { short: '④ 得结论' },
]
const CHIPS = [
  ['电池组 3.00 V', `滑变 ${RMAX} Ω`, `瓶① ${RA} Ω`, `瓶② ${RB} Ω`, `电流表 ${AMM_FS} A`],
  ['两瓶串联', '通电 300 s', `I = ${f2(MAIN.I)} A`, `ΔT₂/ΔT₁ = ${f2(riseRatio(MAIN))}`],
  ['瓶① R = 5 Ω', '通电 300 s', `I ${f2(GUARD.I)} → ${f2(MAIN.I)} A`, `ΔT 比 ${f2(ISQ)} ≈ (${f2(IR)})²`],
  ['Q = I²Rt', 'Q ∝ R　Q ∝ I²　Q ∝ t', '转换法：看升温'],
]
const EL_NAMES = ['电池组', '开关', '电流表', '滑动变阻器', '瓶①（5 Ω）', '瓶②（10 Ω）']

const STEP_CANVAS = [
  [
    '电路：电池组、开关、电流表、滑动变阻器、瓶中两段电阻丝串联成一条回路',
    '两段电阻丝串联 ⇒ 通过它们的电流 I 相同、通电时间 t 相同，只有 R 不同（5 Ω 与 10 Ω）',
    `转换法：热量看不见，用两支温度计读煤油升温 ΔT 来反映 Q（每瓶约 10 g 煤油，CV = ${CVV} J/℃）`,
    '电流表串联测 I；滑动变阻器改变电流，做「同 R、同 t 改 I」的对照实验',
  ],
  [
    '断开开关，把滑片移到最左端 A（接入阻值 0 Ω）：本电路串联 5 + 10 = 15 Ω，电流也只有 0.20 A，很安全',
    `闭合开关：I = E/(R₁+R₂+Rr+r+R_A) = ${f2(E)}/(5+10+0+${rIn}+${CFG.AMM_R}) ≈ ${f2(MAIN.I)} A（两瓶相同）`,
    `通电 300 s：瓶① Q₁ = I²R₁t = ${f1(MAIN.Q1)} J、瓶② Q₂ = I²R₂t = ${f1(MAIN.Q2)} J`,
    `两瓶升温 ΔT₁ = ${f1(MAIN.dT1)} ℃、ΔT₂ = ${f1(MAIN.dT2)} ℃ —— 瓶②是瓶①的 2 倍，正好等于 R₂/R₁`,
  ],
  [
    `换上另一瓶冷的同种煤油（初温 20 ℃），滑片放最右端 B（Rr = 10 Ω）：I = ${f2(GUARD.I)} A，通电 300 s`,
    `瓶①升温只有 ${f1(GUARD.dT1)} ℃（Q = ${f1(GUARD.Q1)} J）—— 电流小，发热少`,
    '断开开关，再换一瓶冷煤油，滑片移到最左端 A（Rr = 0）：I 增大到 0.20 A，通电同样 300 s',
    `瓶①升温 ${f1(MAIN.dT1)} ℃：${f1(MAIN.dT1)} / ${f1(GUARD.dT1)} = ${f2(ISQ)} ≈ (${f2(IR)})² —— 电流变 1.66 倍，热量变 2.76 倍`,
  ],
  [
    `同 I、同 t，比 R：R₂ = 2R₁ ⇒ Q₂ = 2Q₁（${f1(MAIN.dT2)} ℃ vs ${f1(MAIN.dT1)} ℃）`,
    `同 R、同 t，比 I：I 变 ${f2(IR)} 倍 ⇒ Q 变 ${f2(ISQ)} 倍 ≈ (${f2(IR)})² ⇒ Q ∝ I²（不是 ∝ I）`,
    '同 I、同 R，比 t：通电越久热量越多（Q ∝ t）',
    `合起来就是焦耳定律 Q = I²Rt；注意温度 ΔT 只是「间接反映」热量，不能把温度当热量`,
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: `用**转换法**（看两支温度计的升温）探究电流产生的热量与**电流 I、电阻 R、通电时间 t** 的关系，得出 **Q = I²Rt**。`,
  principle: [
    '**① 焦耳定律**：`Q = I²Rt`（Q/J、I/A、R/Ω、t/s）；电流通过导体产生的热量跟 I²、R、t 成正比。',
    `**② 转换法**：热量看不见，用**等质量、同种煤油**的升温 ΔT 反映 Q —— \`ΔT = Q / CV\`（本演示器每瓶约 10 g 煤油，c = 2.1 J/(g·℃)，CV = ${CVV} J/℃）。`,
    '**③ 控制变量法**：两瓶**串联** ⇒ I、t 一定相同，只有 R 不同（比 R）；换冷煤油后改接滑片 ⇒ R、t 相同，只改 I（比 I）；通电时间长短 ⇒ 比 t。',
    `**④ 数量级**：I ≈ ${f2(MAIN.I)} A、R = ${RA} Ω、t = ${HEAT} s ⇒ Q₁ ≈ ${f1(MAIN.Q1)} J，ΔT₁ ≈ ${f1(MAIN.dT1)} ℃（300 s 内升 2 ~ 3 ℃，便于读数）。`,
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、电流表（${AMM_FS} A）、滑动变阻器（${RMAX} Ω 2 A）、焦耳定律演示器（A 组 ${RA} Ω / B 组 ${RB} Ω，各浸一段电阻丝 + 一支温度计，装等质量同种煤油）、导线。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、小灯泡、开关、电阻 5Ω、滑变（0 ~ 10 Ω）、灵敏电流计、电流表、电压表、**焦耳演示器（A/B 5Ω·10Ω）**，自由选取、连线搭建。',
    `**③ 电表口径**：电流表内阻 ${CFG.AMM_R} Ω、量程 ${AMM_FS} A（本实验 ${f1(MAIN.I)} A，约占 1/3 刻度）；本课不需要电压表。`,
    '**④ 安全口径**：滑片**断开时**再移动；煤油温度不超 60 ℃（ΔT ≤ 40 ℃），超过就停止加热。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 6 件器材 —— **电池组 → 开关 → 电流表 → 滑动变阻器 → 瓶①（5 Ω）→ 瓶②（10 Ω）**。',
      '看清接法：两段电阻丝**串联**在同一回路里，所以通过它们的 **I 相同、t 相同**，只有 R 不同。',
      '认识转换法：两支温度计的示数升高 ΔT 越大，说明这段电阻丝放出的**热量越多**（煤油等质量、同种才能比）。',
      `认清铭牌：瓶① ${RA} Ω、瓶② ${RB} Ω；滑变 ${RMAX} Ω 2 A；电流表 ${AMM_FS} A 档。`,
    ],
    [
      '点「▶ 演示」：断开开关，把滑片移到**最左端 A**（接入阻值 0），再闭合开关（本电路 15 Ω，电流仅 0.20 A，安全）。',
      `闭合后读数 **I ≈ ${f2(MAIN.I)} A**：两瓶通过的是**同一个电流**。`,
      `通电 **300 s**（画面 1:75 快放）：瓶① Q₁ = ${f1(MAIN.Q1)} J → ΔT₁ = **${f1(MAIN.dT1)} ℃**；瓶② Q₂ = ${f1(MAIN.Q2)} J → ΔT₂ = **${f1(MAIN.dT2)} ℃**。`,
      `比一比：ΔT₂/ΔT₁ = ${f2(riseRatio(MAIN))} = R₂/R₁ ⇒ **同 I、同 t 时 Q ∝ R**。`,
    ],
    [
      '点「▶ 演示」：先换一瓶**冷的同种煤油**（初温回到 20 ℃），滑片放最右端 B（Rr = 10 Ω），闭合开关通电 300 s。',
      `此时 I = **${f2(GUARD.I)} A**（小电流），瓶①升温只有 **${f1(GUARD.dT1)} ℃**（Q = ${f1(GUARD.Q1)} J），记录第 1 次。`,
      '断开开关，再换一瓶冷煤油，把滑片移到最左端 A（Rr = 0），电流增大到 **0.20 A**，同样通电 300 s。',
      `瓶①升温 **${f1(MAIN.dT1)} ℃**：${f2(ISQ)} ≈ (${f2(IR)})² —— 电流只大 1.66 倍，热量却大 2.76 倍 ⇒ **Q ∝ I²**。`,
    ],
    [
      `看数据表：同 I（${f2(MAIN.I)} A）、同 t（${HEAT} s），R 由 ${RA} Ω 变 ${RB} Ω ⇒ ΔT 由 ${f1(MAIN.dT1)} ℃ 变 ${f1(MAIN.dT2)} ℃（**2 倍**）。`,
      `同 R（瓶① 5 Ω）、同 t，I 由 ${f2(GUARD.I)} A 变 ${f2(MAIN.I)} A ⇒ ΔT 由 ${f1(GUARD.dT1)} ℃ 变 ${f1(MAIN.dT1)} ℃（**${f2(ISQ)} 倍 ≈ I 的平方倍**）。`,
      '同 I、同 R 时通电越久 Q 越大（Q ∝ t）；三项合起来：**Q = I²Rt**。',
      '易错：把「温度升得高」直接说成「热量多」；两瓶煤油不等质量 / 不同种；通电时间太长把煤油烧热溢出。',
    ],
  ],
  notes: [
    [
      '**两瓶必须等质量、同种煤油**，两支温度计规格相同，否则升温不可比（转换法失效）。',
      '温度计的玻璃泡要**浸没在煤油中**，不碰电阻丝、不碰瓶壁；读数时视线与液柱顶端齐平。',
      '电流表**串联**在回路里，正负接线柱不能接反（电流「+」进「−」出），量程先大后小。',
    ],
    [
      '连线、改线时开关必须**断开**；移动滑片也在**断开状态**下进行。',
      `量程：电流表 ${AMM_FS} A（本组 ${f2(MAIN.I)} A）✓；不要用 3 A 档去测 0.2 A（读数误差大）。`,
      '⚠ 通电时间不要过长：煤油温度超过 60 ℃ 就停止加热（本演示 ΔT 上限 40 ℃），以免烫伤或煤油溢出。',
    ],
    [
      '换「冷煤油」是为了让两次的**初温相同**（都 20 ℃），否则升温 ΔT 不可比。',
      '两次通电时间必须**相同**（都 300 s），只改电流，才符合控制变量法。',
      '⚠ 换煤油、改接线路时先**断开开关**；煤油易燃，远离明火，实验后及时断电。',
    ],
    [
      '**温度 ≠ 热量**：温度计只「间接反映」热量，说「瓶②温度高所以热量多」要限定在等质量、同种煤油的前提下。',
      '**Q ∝ I²** 不是 Q ∝ I：电流变 2 倍，热量变 4 倍；本实验电流 1.66 倍 → 热量 2.76 倍。',
      '⚠ 焦耳定律只适用于**纯电阻**用电器（电阻丝、灯泡），电动机等非纯电阻不能直接用 Q = I²Rt 当总热量。',
    ],
  ],
  conclusion: [
    `焦耳定律实验的器材与接法：两段电阻丝**串联**（I、t 相同）+ 两支温度计（转换法），滑变改变电流 —— 焦耳定律 ` + '`Q = I²Rt`' + `。`,
    `同 I、同 t：R₂ = 2R₁ ⇒ Q₂ = 2Q₁（ΔT 由 ${f1(MAIN.dT1)} ℃ 到 ${f1(MAIN.dT2)} ℃）⇒ **Q ∝ R**。`,
    `同 R、同 t：I 由 ${f2(GUARD.I)} A 增到 ${f2(MAIN.I)} A（${f2(IR)} 倍）⇒ Q 增到 **${f2(ISQ)} 倍 ≈ (${f2(IR)})²** ⇒ **Q ∝ I²**。`,
    `合起来：**Q = I²Rt**；同 I、同 R 时 Q ∝ t。转换法看升温，但**温度不等于热量**（须等质量、同种煤油）。`,
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：同电流同时间，比电阻', '▶ 演示：同电阻同时间，比电流', '▶ 演示：数据处理与结论'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：电池组 E = ${f2(E)} V、r = ${rIn} Ω、滑变 0 ~ ${RMAX} Ω、电流表内阻 ${CFG.AMM_R} Ω（由引擎 CFG 派生）；发热电阻取 CFG.JOULE_SET_A = ${RA} Ω（瓶①）、CFG.JOULE_SET_B = ${RB} Ω（瓶②），与 Tab2 器材栏「焦耳演示器（A/B）」同值。I = E/(R₁+R₂+Rr+r+R_A)：滑片最左 Rr = 0 → I = ${f2(MAIN.I)} A，最右 Rr = ${RMAX} Ω → I = ${f2(GUARD.I)} A。Q = I²Rt；转换法用每瓶约 10 g 煤油（c = 2.1 J/(g·℃)，CV = ${CVV} J/℃）的升温 ΔT = Q/CV：300 s 通电 → 瓶① ${f1(MAIN.dT1)} ℃ / 瓶② ${f1(MAIN.dT2)} ℃（比值 ${f2(riseRatio(MAIN))} = R₂/R₁），小电流 ${f1(GUARD.dT1)} ℃ → 大电流 ${f1(MAIN.dT1)} ℃（比值 ${f2(ISQ)} ≈ (${f2(IR)})²）。画面按 1:75 快放（300 s 通电 ↔ 4 s 画面）；两支温度计按 20 ~ 30 ℃ 量程画（分度 0.1 ℃，读 ΔT 一目了然），煤油温度上限 ${TMAX} ℃（ΔT ≤ 40 ℃）安全截断。画面可点击开关、拖动滑片（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：瓶① ${RA} Ω · 瓶② ${RB} Ω · E=${f2(E)} V · 1:75 快放`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十八章 电功率 · 第 4 节 焦耳定律'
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

/**
 * 回路几何：上横线走滑变（A、D 接入）、右竖线电流表、
 * 下横线 电池组 → 瓶①（5 Ω）→ 瓶②（10 Ω）→ 开关（瓶底两根引线让位给导线）
 */
function loopGeom(G) {
  const availTop = G.stageTop + 4
  const availH = G.stageBot - availTop
  /* 让回路铺满左侧舞台：宽度尽量到 600（整体左移 8 给右侧电流表圆盘留位），竖向用满可用高度
     （瓶子 88s + 滑变 41s + 内部 30s 需要 loopH ≥ 158s；瓶底三行标注 + 图例需要 118s） */
  let loopW = Math.min(G.stageW - 34, 600)
  let s = Math.max(0.74, Math.min(1.35, Math.min(loopW / 360, availH / 277)))
  let loopH = Math.round(Math.min(loopW * 0.92, availH - 118 * s))
  for (; loopW >= 240 && loopH < 158 * s; loopW -= 8) {
    s = Math.max(0.74, Math.min(1.35, Math.min(loopW / 360, availH / 277)))
    loopH = Math.round(Math.min(loopW * 0.92, availH - 118 * s))
  }
  const span = Math.min(availH, loopH + 118 * s)
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 36 * s
  const yB = yT + loopH
  const cx = G.cx - 8
  const xL = cx - loopW / 2, xR = cx + loopW / 2
  const midY = (yT + yB) / 2
  const RW = 124 * s
  const bxL = cx - RW / 2, bxR = cx + RW / 2
  const boxH = 17 * s
  const yBoxTop = yT + 24 * s
  const yBox = yBoxTop + boxH / 2
  const yBoxBot = yBoxTop + boxH
  const jog = bxL - 12 * s
  const hMet = symHalf('meter', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const battX = xL + loopW * 0.13
  const b1X = xL + loopW * 0.395
  const b2X = xL + loopW * 0.625
  const swX = xL + loopW * 0.87
  const gap = 15 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return { loopW, loopH, s, cx, xL, xR, yT, yB, midY, RW, bxL, bxR, boxH, yBoxTop, yBox, yBoxBot, jog, hMet, hBat, hSw, battX, b1X, b2X, swX, gap, pMin, pMax }
}

/** 电流路径（红点：电源 + → 瓶①、瓶②（沿瓶底引线绕过）→ 开关 → 电流表 ↑ → 滑变 ← → 回电源） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBat, hSw, battX, b1X, b2X, swX, gap, bxL, bxR, jog, yBoxTop, yBox } = LG
  const lift = 8
  return [
    { x: battX + hBat, y: yB },
    { x: b1X - gap, y: yB }, { x: b1X - gap, y: yB - lift }, { x: b1X + gap, y: yB - lift }, { x: b1X + gap, y: yB },
    { x: b2X - gap, y: yB }, { x: b2X - gap, y: yB - lift }, { x: b2X + gap, y: yB - lift }, { x: b2X + gap, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
    { x: xR, y: yB }, { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
/** 滑片位置（0 = 最左 A 端、接入 0；1 = 最右 B 端、接入最大）：步② 1 → 0（断开时）；步③ 第二轮 1 → 0（断开时） */
function sliderAuto(step, t) {
  if (step === 1) {
    const [m0, m1] = TL1.M
    if (t <= m0) return 1
    if (t >= m1) return 0
    return 1 - smooth((t - m0) / (m1 - m0))
  }
  if (step === 2) {
    const [m0, m1] = TL2.M
    if (t <= m0) return 1
    if (t >= m1) return 0
    return 1 - smooth((t - m0) / (m1 - m0))
  }
  return 0
}

function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  else if (step === 2) {
    lever = user.sw !== null
      ? (user.sw ? 1 : 0)
      : (t < TL2.OFF
        ? clamp01((t - TL2.CLOSE) / (TL2.CLOSE1 - TL2.CLOSE))
        : clamp01((t - TL2.CLOSE2) / (TL2.CLOSE2_1 - TL2.CLOSE2)))
  }
  const on = lever >= 0.999
  const phase = step === 2 && t >= TL2.SWAP2 ? 1 : 0
  const r = step === 3 ? 1 : (user.r !== null ? clamp01(user.r) : sliderAuto(step, t))
  const Iw = currentAt(CFG, r)
  const I = on ? Iw : 0
  // 通电时间（演示秒）与热量：由时间轴解析算出（不逐帧积分，切步/拖滑片都不会漂）
  let simT = 0
  if (user.sw !== null) simT = on ? HEAT : 0
  else if (step === 1) simT = on && t >= TL1.T0 ? Math.min(HEAT, (t - TL1.T0) * SPEED) : 0
  else if (step === 2) {
    if (phase === 0) simT = on && t >= TL2.T0 ? Math.min(HEAT, (t - TL2.T0) * SPEED) : 0
    else simT = on && t >= TL2.T2 ? Math.min(HEAT, (t - TL2.T2) * SPEED) : 0
  }
  const Q1 = I * I * RA * simT
  const Q2 = I * I * RB * simT
  const lim = TMAX - T0
  const dT1 = Math.min(lim, Q1 / CVV)
  const dT2 = Math.min(lim, Q2 / CVV)
  return {
    lever, on, r, Rr: r * RMAX, I, Iw, simT, Q1, Q2, dT1, dT2,
    T1: T0 + dT1, T2: T0 + dT2, phase,
    manual: user.sw !== null || user.r !== null,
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
  const maxX = G.panelX - 8
  let x = x0
  for (const [label, col] of items) {
    ctx.save()
    ctx.font = `900 8.8px ${FONT}`
    const w = ctx.measureText(label).width + 24
    ctx.restore()
    if (x + w > maxX) break
    const y = G.stageTop - 24
    rr(ctx, x, y, w, 20, 10)
    ctx.fillStyle = hexA(col, 0.16)
    ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55)
    ctx.lineWidth = 1
    ctx.stroke()
    txt(ctx, label, x + w / 2, y + 10.5, { color: col, fs: 8.8, weight: 900, align: 'center' })
    x += w + 8
  }
}

/* 公共：顶部标题 + 数据条 */
function drawTopBar(ctx, G, title, chips) {
  txt(ctx, title, G.x0, G.top + 20, { color: '#F3F7FB', fs: fitFs(ctx, title, 13.6, G.panelX - 18 - G.x0, FONT, 900), weight: 900 })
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
  const lx = G.x0 + Math.max(6, (G.stageW - 250) / 2)
  const s1 = '红点：电流方向（电源 + 极 → − 极）'
  const s2 = '黄点：自由电子（− 极 → + 极，与电流方向相反）'
  const fs = Math.min(7.6, fitFs(ctx, s2, 7.6, G.stageW - 26))
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 14, 2.3, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 14, y1, { color: on ? '#FF8A80' : '#78909C', fs, weight: 800 })
  txt(ctx, s2, lx + 14, y1 + 14, { color: on ? '#FFE082' : '#78909C', fs, weight: 800 })
}

/* ==================== 滑动变阻器（暗场，与 practiceRheostat / bulbPower 同一套画法） ==================== */
function drawStageRheo(ctx, LG, ui, hl, clock) {
  const { s, yT, yBoxTop, yBox, yBoxBot, bxL, bxR, boxH, RW, pMin, pMax } = LG
  const on = ui.on
  const ax = pMin + ui.r * (pMax - pMin)
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const GOLD = '#FFD54F'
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

/** 煤油瓶：玻璃泡 + 煤油 + 绕在泡内的电阻丝（圈数 ∝ R）+ 插入式温度计（转换法读数）
 *  温度计按 20 ~ 30 ℃ 量程画（分度 0.1 ℃，实验室常用小量程温度计），ΔT = 2.8 ℃ 也能看清液柱 */
const THERMO_SPAN = 10

function drawBottle(ctx, cx, baseY, o) {
  const { s, R, T, on, clock } = o
  const w = 26 * s, h = 54 * s
  const by = baseY - 15 * s - h          // 瓶底 y（留 15s 给两根引线）
  const leadX = 15 * s
  const heat = clamp01((T - T0) / THERMO_SPAN)
  const wireOn = on ? '#38BDF8' : '#546E7A'

  /* 两根引线：从瓶底绕到下面的导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = 2.0 * s + 0.6; ctx.lineCap = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.7)'; ctx.shadowBlur = 6 }
  ctx.beginPath()
  ctx.moveTo(cx - leadX, baseY); ctx.lineTo(cx - leadX, by + h - 5 * s)
  ctx.moveTo(cx + leadX, baseY); ctx.lineTo(cx + leadX, by + h - 5 * s)
  ctx.stroke()
  ctx.restore()

  /* 玻璃泡（试管形：下圆角） */
  rr(ctx, cx - w / 2, by, w, h, 5 * s)
  ctx.fillStyle = 'rgba(16,30,50,0.72)'
  ctx.fill()
  ctx.strokeStyle = '#9FB6C4'; ctx.lineWidth = 1.5 * s
  ctx.stroke()

  /* 煤油（受热后颜色偏红） */
  const oilTop = by + 11 * s
  ctx.save()
  rr(ctx, cx - w / 2 + 1.8 * s, oilTop, w - 3.6 * s, h - (oilTop - by) - 2.6 * s, 4 * s)
  ctx.fillStyle = heat > 0.02
    ? `rgba(255,${Math.round(182 - 52 * heat)},${Math.round(86 - 44 * heat)},0.62)`
    : 'rgba(255,190,96,0.46)'
  ctx.fill()
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = 'rgba(255,214,140,0.75)'; ctx.lineWidth = 1 * s
  ctx.beginPath(); ctx.moveTo(cx - w / 2 + 2.4 * s, oilTop); ctx.lineTo(cx + w / 2 - 2.4 * s, oilTop); ctx.stroke()
  ctx.restore()

  /* 电阻丝（圈数 ∝ R：5 Ω 3 圈、10 Ω 5 圈，密绕在泡底） */
  const loops = Math.max(3, Math.round(R / 2))
  const cy0 = by + h - 17 * s
  const cy1 = by + h - 8 * s
  const hotCol = `rgba(${Math.round(196 + 59 * heat)},${Math.round(126 - 66 * heat)},${Math.round(64 - 24 * heat)},${(0.72 + 0.28 * heat).toFixed(2)})`
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = 1.4 * s; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(cx - leadX, by + h - 5 * s); ctx.lineTo(cx - 6.6 * s, cy1)
  ctx.moveTo(cx + leadX, by + h - 5 * s); ctx.lineTo(cx + 6.6 * s, cy1)
  ctx.stroke()
  ctx.strokeStyle = hotCol
  ctx.lineWidth = 1.3 * s
  for (let i = 0; i < loops; i++) {
    const yy = cy0 + (cy1 - cy0) * (loops > 1 ? i / (loops - 1) : 0)
    ctx.beginPath()
    ctx.ellipse(cx, yy, 6.4 * s, 1.5 * s, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()

  /* 气泡（受热上升） */
  if (on && heat > 0.06) {
    ctx.save()
    ctx.fillStyle = `rgba(255,255,255,${(0.3 + 0.35 * heat).toFixed(2)})`
    for (let i = 0; i < 3; i++) {
      const ph = (clock * 0.55 + i * 0.34) % 1
      const yy = cy0 - ph * (cy0 - oilTop) * 0.9
      ctx.beginPath()
      ctx.arc(cx + (i - 1) * 4.2 * s, yy, 1.7 * s, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  /* 橡胶塞 + 温度计（液柱高度 ∝ (T − 20)/(60 − 20)） */
  ctx.save()
  const tw = 4.6 * s
  const tTop = by - 30 * s
  const tBot = by + 28 * s
  ctx.fillStyle = '#5B4636'
  rr(ctx, cx - 7 * s, by - 4.5 * s, 14 * s, 5.5 * s, 1.6 * s)
  ctx.fill()
  rr(ctx, cx - tw / 2 - 1.1 * s, tTop, tw + 2.2 * s, tBot - tTop, (tw + 2.2 * s) / 2)
  ctx.fillStyle = '#F7FBFF'; ctx.fill()
  ctx.strokeStyle = '#8CA2B4'; ctx.lineWidth = 1.1 * s; ctx.stroke()
  const span = tBot - 4 * s - (tTop + 3 * s)
  const colH = Math.max(2.6 * s, span * clamp01((T - T0) / THERMO_SPAN))
  rr(ctx, cx - 1.05 * s, tBot - 4 * s - colH, 2.1 * s, colH, 1.05 * s)
  ctx.fillStyle = '#EF5350'; ctx.fill()
  ctx.beginPath(); ctx.arc(cx, tBot + 1.6 * s, 2.9 * s, 0, Math.PI * 2)
  ctx.fillStyle = '#EF5350'; ctx.fill()
  ctx.strokeStyle = '#C62828'; ctx.lineWidth = 0.8 * s; ctx.stroke()
  ctx.strokeStyle = 'rgba(140,162,180,0.85)'; ctx.lineWidth = 0.9 * s
  for (let i = 1; i <= 4; i++) {
    const yy = tBot - 4 * s - (span * i) / 4
    ctx.beginPath(); ctx.moveTo(cx + tw / 2 + 0.6 * s, yy); ctx.lineTo(cx + tw / 2 + 2.6 * s, yy); ctx.stroke()
  }
  ctx.restore()
}

/* ① 认器材：高亮框（电池组 → 开关 → 电流表 → 滑变 → 瓶① → 瓶②） */
function hlBox(LG, i) {
  const { s, yT, yB, midY, xR, bxL, RW, yBoxBot, battX, b1X, b2X, swX, hBat, hSw, hMet } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 40 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 50 * s] }
  if (i === 2) return { circ: [xR, midY, hMet + 9 * s] }
  if (i === 3) return { rect: [bxL - 10 * s, yT - 12 * s, RW + 20 * s, yBoxBot + 30 * s - (yT - 12 * s)] }
  if (i === 4) return { rect: [b1X - 20 * s, yB - 96 * s, 40 * s, 100 * s] }
  return { rect: [b2X - 20 * s, yB - 96 * s, 40 * s, 100 * s] }
}

/* ==================== 舞台（步 ①~③）：电路回路 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx) {
  const { s, loopW, cx, xL, xR, yT, yB, midY, bxR, jog, hMet, hBat, hSw, battX, b1X, b2X, swX, gap } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const ax = LG.pMin + ui.r * (LG.pMax - LG.pMin)

  /* 导线：下边（电池 → 瓶①②（让位引线）→ 开关）、右边（电流表）、上边（滑变）、左边 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(b1X - gap, yB)
  ctx.moveTo(b1X + gap, yB); ctx.lineTo(b2X - gap, yB)
  ctx.moveTo(b2X + gap, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xR, yB); ctx.lineTo(xR, midY + hMet)
  ctx.moveTo(xR, midY - hMet); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(bxR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, LG.yBox); ctx.lineTo(LG.bxL, LG.yBox)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电流方向箭头（红）：下边 → 右；右边 ↑；上边 ←；左边 ↓ */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + b1X - gap) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (b1X + gap + b2X - gap) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (b2X + gap + swX - hSw) / 2, yB + 9, 'r', ac, sz)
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

  /* 电流表（右竖边，串联；文字放表左侧，避开导线） */
  symMeter(ctx, xR, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  txt(ctx, '电流表 A', xR - hMet - 6 * s, midY - 8.5 * s, { color: '#90A4AE', fs: fitFs(ctx, '电流表 A', 7.6 * s, loopW * 0.32), weight: 800, align: 'right' })
  txt(ctx, `I = ${f2(ui.I)} A`, xR - hMet - 6 * s, midY + 6.5 * s, { color: on ? '#7DD3FC' : '#607D8B', fs: fitFs(ctx, `I = ${f2(ui.I)} A`, 9.4 * s, loopW * 0.32, MONO, 900), weight: 900, align: 'right', font: MONO })

  /* 两瓶煤油（底边）：瓶① 5 Ω、瓶② 10 Ω，串联同电流 */
  drawBottle(ctx, b1X, yB, { s, R: RA, T: ui.T1, on, clock })
  drawBottle(ctx, b2X, yB, { s, R: RB, T: ui.T2, on, clock })
  const labFs = 8.0 * s
  txt(ctx, `瓶① ${RA} Ω`, b1X, yB + 15 * s, { color: on ? '#FFE082' : '#90A4AE', fs: fitFs(ctx, `瓶① ${RA} Ω`, labFs, loopW * 0.24), weight: 900, align: 'center' })
  txt(ctx, `T₁ = ${f1(ui.T1)} ℃`, b1X, yB + 27 * s, { color: ui.dT1 > 0.05 ? '#FF8A80' : '#90A4AE', fs: fitFs(ctx, `T₁ = ${f1(ui.T1)} ℃`, 8.0 * s, loopW * 0.24, MONO, 900), weight: 900, align: 'center', font: MONO })
  txt(ctx, `ΔT₁ = ${f1(ui.dT1)} ℃`, b1X, yB + 39 * s, { color: ui.dT1 > 0.05 ? '#FFB74D' : '#607D8B', fs: fitFs(ctx, `ΔT₁ = ${f1(ui.dT1)} ℃`, 7.4 * s, loopW * 0.24, MONO, 900), weight: 900, align: 'center', font: MONO })
  txt(ctx, `瓶② ${RB} Ω`, b2X, yB + 15 * s, { color: on ? '#FFE082' : '#90A4AE', fs: fitFs(ctx, `瓶② ${RB} Ω`, labFs, loopW * 0.24), weight: 900, align: 'center' })
  txt(ctx, `T₂ = ${f1(ui.T2)} ℃`, b2X, yB + 27 * s, { color: ui.dT2 > 0.05 ? '#FF8A80' : '#90A4AE', fs: fitFs(ctx, `T₂ = ${f1(ui.T2)} ℃`, 8.0 * s, loopW * 0.24, MONO, 900), weight: 900, align: 'center', font: MONO })
  txt(ctx, `ΔT₂ = ${f1(ui.dT2)} ℃`, b2X, yB + 39 * s, { color: ui.dT2 > 0.05 ? '#FFB74D' : '#607D8B', fs: fitFs(ctx, `ΔT₂ = ${f1(ui.dT2)} ℃`, 7.4 * s, loopW * 0.24, MONO, 900), weight: 900, align: 'center', font: MONO })

  /* 温度上限提示（步②/③ 到顶才显示） */
  if (ui.dT2 >= TMAX - T0 - 0.01) {
    const warn = `⚠ 煤油已到 ${TMAX} ℃ 安全上限，停止加热`
    txt(ctx, warn, cx, yB - 100 * s, { color: '#FF8A80', fs: fitFs(ctx, warn, 8.4 * s, loopW * 0.8), weight: 900, align: 'center' })
  }

  /* 电池组 + 开关（底边） */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  txt(ctx, `电池组 ${f2(E)} V`, battX, yB + 16 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 ${f2(E)} V`, 7.6 * s, loopW * 0.24), weight: 800, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 16 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })
  const tTxt = `通电 t = ${f0(ui.simT)} s`
  txt(ctx, tTxt, swX, yB + 29 * s, { color: ui.simT > 0.5 ? '#FFD54F' : '#607D8B', fs: fitFs(ctx, tTxt, 8.0 * s, loopW * 0.24, MONO, 900), weight: 900, align: 'center', font: MONO })

  /* 滑动变阻器（上边）：读数与滑片位置合成一行放在盒上方，避开两支温度计 */
  drawStageRheo(ctx, LG, ui, 1, clock)
  const rTxt = `滑片${ui.r >= 0.985 ? '在最右端 B' : ui.r <= 0.015 ? '在最左端 A' : `距 A 端 ${Math.round(ui.r * 100)}%`} · 接入 Rr = ${f1(ui.Rr)} Ω`
  txt(ctx, rTxt, cx, LG.yT - 24 * s, { color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, rTxt, 9.2 * s, loopW * 0.86), weight: 900, align: 'center' })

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
  const hA = 98, hB = 86, hC = 76, hWarn = 54, hBan = 38, gap = 10
  const total = hA + hB + hC + hWarn + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const green = '#81C784', blue = '#64B5F6', gold = '#FFD54F', red = '#FF8A80', orange = '#FFB74D'
  const aOn = t >= TL3.A, bOn = t >= TL3.B, cOn = t >= TL3.C, wOn = t >= TL3.WARN, conOn = t >= TL3.CONC

  const block = (h, on, col, badge) => {
    rr(ctx, x0, y, W, h, 10)
    ctx.fillStyle = on ? hexA(col, 0.10) : 'rgba(255,255,255,0.03)'; ctx.fill()
    ctx.strokeStyle = on ? hexA(col, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
    const bw = 62
    rr(ctx, x0 + 10, y + 7, bw, 17, 8.5)
    ctx.fillStyle = on ? hexA(col, 0.22) : 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = on ? hexA(col, 0.8) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, badge, x0 + 10 + bw / 2, y + 16, { color: on ? col : '#607D8B', fs: 8.2, weight: 900, align: 'center' })
  }

  /* A：数据表（同 I、同 t，比 R） */
  block(hA, aOn, green, '数据表')
  if (aOn) {
    const head = `两瓶串联：I = ${f2(MAIN.I)} A、t = ${HEAT} s 相同，只有 R 不同`
    txt(ctx, head, x0 + 82, y + 16, { color: '#ECEFF1', fs: fitFs(ctx, head, 8.8, W - 92), weight: 900 })
    const cR = x0 + W * 0.30, cI = x0 + W * 0.44, cQ = x0 + W * 0.60, cT = x0 + W * 0.78, cS = x0 + W * 0.91
    txt(ctx, 'R / Ω', cR, y + 34, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
    txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
    txt(ctx, 'Q = I²Rt / J', cQ, y + 34, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
    txt(ctx, 'ΔT / ℃', cT, y + 34, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
    txt(ctx, '倍数', cS, y + 34, { color: '#90A4AE', fs: 7.4, weight: 800, align: 'center' })
    const rows = [
      ['瓶①', RA, MAIN.Q1, MAIN.dT1, '1×'],
      ['瓶②', RB, MAIN.Q2, MAIN.dT2, '2×'],
    ]
    rows.forEach(([name, R, Q, dT, ratio], i) => {
      const yy = y + 55 + i * 17
      txt(ctx, name, x0 + 20, yy, { color: '#CFD8DC', fs: 9.0, weight: 800 })
      txt(ctx, f0(R), cR, yy, { color: '#A5D6A7', fs: 9.2, weight: 900, align: 'center', font: MONO })
      txt(ctx, f2(MAIN.I), cI, yy, { color: '#7DD3FC', fs: 9.2, weight: 900, align: 'center', font: MONO })
      txt(ctx, f1(Q), cQ, yy, { color: '#FFD54F', fs: 9.2, weight: 900, align: 'center', font: MONO })
      txt(ctx, f1(dT), cT, yy, { color: i === 0 ? '#A5D6A7' : '#FFB74D', fs: 9.2, weight: 900, align: 'center', font: MONO })
      txt(ctx, ratio, cS, yy, { color: '#90A4AE', fs: 9.0, weight: 800, align: 'center' })
    })
    const foot = `ΔT 比 = ${f2(riseRatio(MAIN))} = R₂/R₁ ⇒ 同 I、同 t 时 Q ∝ R`
    txt(ctx, foot, x0 + 14, y + 89, { color: gold, fs: fitFs(ctx, foot, 8.4, W - 28), weight: 900 })
  } else {
    txt(ctx, '把每次的 R、I、t、Q、ΔT 记入表格（本课两瓶串联，I、t 相同）', x0 + 82, y + 40, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hA + gap

  /* B：同 R 同 t 改 I */
  block(hB, bOn, blue, 'Q ∝ I²')
  if (bOn) {
    const fml = `同一个瓶①（${RA} Ω）：I ${f2(GUARD.I)} A → ΔT ${f1(GUARD.dT1)} ℃；I ${f2(MAIN.I)} A → ΔT ${f1(MAIN.dT1)} ℃`
    txt(ctx, fml, x0 + 14, y + 38, { color: '#A5D6A7', fs: fitFs(ctx, fml, 8.8, W - 28), weight: 800 })
    const l2 = `ΔT 比 ${f2(ISQ)} ≈ (${f2(IR)})² = ${f2(ISQ)} —— 电流只大 ${f2(IR)} 倍，热量却大 ${f2(ISQ)} 倍`
    txt(ctx, l2, x0 + 14, y + 57, { color: gold, fs: fitFs(ctx, l2, 8.6, W - 28), weight: 900 })
    const l3 = '⇒ 同 R、同 t 时 Q ∝ I²（不是 ∝ I；电流变 2 倍，热量变 4 倍）'
    txt(ctx, l3, x0 + 14, y + 74, { color: '#CFD8DC', fs: fitFs(ctx, l3, 8.2, W - 28), weight: 700 })
  } else {
    txt(ctx, '换了冷煤油、改了电流以后，瓶①的升温会变几倍？跟电流的倍数一样吗？', x0 + 82, y + 40, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hB + gap

  /* C：同 I 同 R 改 t */
  block(hC, cOn, orange, 'Q ∝ t')
  if (cOn) {
    const l1 = `同 I、同 R 时热量与通电时间成正比：t = ${HEAT} s → Q₁ = ${f1(MAIN.Q1)} J；t = ${HEAT / 2} s → Q₁ = ${f1(MAIN.Q1 / 2)} J`
    const l2 = '通电越久，煤油升得越高 —— 这就是「电炉丝通电久了更烫」的道理'
    txt(ctx, l1, x0 + 14, y + 38, { color: '#FFE0B2', fs: fitFs(ctx, l1, 8.8, W - 28), weight: 800 })
    txt(ctx, l2, x0 + 14, y + 59, { color: '#CFD8DC', fs: fitFs(ctx, l2, 8.4, W - 28), weight: 700 })
  } else {
    txt(ctx, '想一想：同一个瓶、同样的电流，通电时间加长，热量会怎样？（Q ∝ t）', x0 + 82, y + 38, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hC + gap

  /* 易错 */
  rr(ctx, x0, y, W, hWarn, 10)
  ctx.fillStyle = wOn ? hexA(red, 0.12) : 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = wOn ? hexA(red, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = '易错 1：把「温度升得高」直接当成「热量多」—— 只有等质量、同种煤油时升温才能反映热量'
    const l2 = '易错 2：把 Q ∝ I² 写成 Q ∝ I；两瓶煤油不等质量；通电太久把煤油烧热溢出'
    txt(ctx, l1, x0 + 12, y + 20, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.6, W - 24), weight: 900 })
    txt(ctx, l2, x0 + 12, y + 40, { color: red, fs: fitFs(ctx, l2, 8.2, W - 24), weight: 800 })
  } else {
    txt(ctx, '易错辨析：温度等于热量吗？热量与电流是一次方还是二次方关系？', x0 + 12, y + 28, { color: '#607D8B', fs: 8.4, weight: 700 })
  }
  y += hWarn + gap

  /* 横幅 */
  const ban = `Q = I²Rt ｜ 同 I、t：Q ∝ R ｜ 同 R、t：Q ∝ I² ｜ 同 I、R：Q ∝ t`
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, x0 + W / 2, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.2, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['实验方法', '控制变量', gold], ['连接方式', '串联', blue], ['测热量', '转换法', green]],
      status: k >= 6 ? '✓ 6 件器材认全：两瓶串联，I、t 相同只有 R 不同' : `○ 认识器材与接法（${k} / 6）`,
      col: k >= 6 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1 || step === 2) {
    let status
    if (!ui.on) status = step === 1 ? '○ 断开开关 · 把滑片移到最左端（接入 0）再闭合' : (ui.phase === 0 ? '○ 断开开关 · 把滑片放到最右端（Rr = 10 Ω）再闭合' : '○ 已换冷煤油 · 把滑片移到最左端再闭合')
    else if (ui.manual) status = `● 通路 · 手动读数：ΔT₁ = ${f1(ui.dT1)} ℃、ΔT₂ = ${f1(ui.dT2)} ℃`
    else if (step === 1) status = ui.simT >= HEAT - 0.01 ? '● 通路 · 300 s 到：瓶②升温是瓶①的 2 倍 ⇒ Q ∝ R' : `● 通路 · 通电计时中（${f0(ui.simT)} / ${HEAT} s）`
    else status = ui.phase === 0
      ? (ui.simT >= HEAT - 0.01 ? `● 第 1 次完成：I = ${f2(GUARD.I)} A、ΔT₁ = ${f1(GUARD.dT1)} ℃` : `● 第 1 次通电中（${f0(ui.simT)} / ${HEAT} s）`)
      : (ui.simT >= HEAT - 0.01 ? `● 第 2 次完成：I = ${f2(MAIN.I)} A、ΔT₁ = ${f1(MAIN.dT1)} ℃` : `● 第 2 次通电中（${f0(ui.simT)} / ${HEAT} s）`)
    return {
      tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['瓶① ΔT₁', `${f1(ui.dT1)} ℃`, ui.dT1 > 0.05 ? gold : grey], ['瓶② ΔT₂', `${f1(ui.dT2)} ℃`, ui.dT2 > 0.05 ? '#FF8A80' : grey]],
      status,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [['小电流升温', t >= TL3.B ? `${f1(GUARD.dT1)} ℃` : '—', t >= TL3.B ? green : grey], ['大电流升温', t >= TL3.B ? `${f1(MAIN.dT1)} ℃` : '—', t >= TL3.B ? gold : grey], ['热量比', t >= TL3.B ? `${f2(ISQ)}` : '—', t >= TL3.B ? '#FF8A80' : grey]],
    status: t >= TL3.CONC ? 'Q = I²Rt ｜ Q ∝ R、Q ∝ I²、Q ∝ t' : '正在处理数据……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '探究焦耳定律', x + 12, y + 15, { color: '#ECEFF1', fs: 11.2, weight: 900 })
  const sub = [
    '认识器材与接法：两瓶串联 · 转换法看升温',
    '同电流、同时间，比电阻（Q ∝ R）',
    '同电阻、同时间，比电流（Q ∝ I²）',
    '数据处理：Q = I²Rt 与三条结论',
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
  txt(ctx, d.status, x + w / 2, y + 93.5, { color: d.col, fs: fitFs(ctx, d.status, 7.6, w - 36), weight: 900, align: 'center' })
  return y + h + 6
}

function formulaLines(step, ui) {
  if (step === 0) {
    return [
      { t: '电路：电池组 → 开关 → 电流表 → 滑变 → 瓶① 5 Ω → 瓶② 10 Ω', col: '#CFD8DC' },
      { t: '两瓶串联 ⇒ I 相同、t 相同，只有 R 不同（控制变量）', col: '#7DD3FC' },
      { t: '转换法：ΔT = Q / CV，CV = 21 J/℃（等质量同种煤油）', col: '#FFD54F' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '闭合开关前，把滑片移到最左端 A（接入 0 Ω）', col: '#CFD8DC' },
        { t: `串联 5 + 10 = 15 Ω ⇒ I = ${f2(MAIN.I)} A，两瓶相同`, col: '#7DD3FC', mono: true },
        { t: '转换法：看两支温度计谁升得快', col: '#FFD54F' },
      ]
    }
    return [
      { t: `I = ${f2(ui.I)} A　t = ${f0(ui.simT)} s（两瓶相同）`, col: '#A5D6A7', big: true },
      { t: `Q₁ = I²R₁t = ${f1(ui.Q1)} J → ΔT₁ = ${f1(ui.dT1)} ℃`, col: '#7DD3FC', mono: true },
      { t: `Q₂ = I²R₂t = ${f1(ui.Q2)} J → ΔT₂ = ${f1(ui.dT2)} ℃`, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '换一瓶冷煤油（初温 20 ℃），只改电流重做', col: '#CFD8DC' },
        { t: `滑片最右：Rr = ${RMAX} Ω → I = ${f2(GUARD.I)} A`, col: '#7DD3FC', mono: true },
        { t: `滑片最左：Rr = 0 → I = ${f2(MAIN.I)} A`, col: '#FFD54F', mono: true },
      ]
    }
    return [
      { t: `第 ${ui.phase === 0 ? 1 : 2} 次：I = ${f2(ui.I)} A　t = ${f0(ui.simT)} s`, col: '#A5D6A7', big: true },
      { t: `Q₁ = I²R₁t = ${f1(ui.Q1)} J → ΔT₁ = ${f1(ui.dT1)} ℃`, col: '#7DD3FC', mono: true },
      { t: `热量比 ${f2(ISQ)} ≈ (${f2(IR)})² ⇒ Q ∝ I²`, col: '#FFD54F' },
    ]
  }
  return [
    { t: `① 同 I、t：R₂ = 2R₁ ⇒ Q₂ = 2Q₁（${f1(MAIN.dT1)} → ${f1(MAIN.dT2)} ℃）`, col: '#A5D6A7' },
    { t: `② 同 R、t：I ×${f2(IR)} ⇒ Q ×${f2(ISQ)} ≈ (${f2(IR)})²`, col: '#7DD3FC' },
    { t: '③ 同 I、R：Q ∝ t　⇒ 合起来 Q = I²Rt', col: '#FFD54F' },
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
  txt(ctx, '焦耳定律实验的四个要点', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['转换法', '看煤油升温 ΔT', '#FFD54F', step === 0 || step === 3],
    ['控制变量', '串联 ⇒ I、t 相同', '#81C784', step === 0 || step === 1],
    ['Q = I²Rt', 'Q ∝ R、I²、t', '#64B5F6', step === 1 || step === 2],
    ['温度 ≠ 热量', '须等质量、同种煤油', '#FF8A80', step === 2 || step === 3],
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

/** 步②：两瓶对照表（按 step 门控，只在本步揭示） */
function tableCard2(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 112
  darkPanel(ctx, x, y, w, h)
  const rec = step === 1 ? t >= TL1.P : true
  const title = `数据记录表：I、t 相同，比 R${rec ? `（I = ${f2(MAIN.I)} A · t = ${HEAT} s）` : ''}`
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 9.0, w - 22), weight: 900 })

  const cN = x + 30, cR = x + 84, cI = x + 138, cT = x + 190, cQ = x + 238, cD = x + 280
  txt(ctx, '瓶', cN, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'R / Ω', cR, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 't / s', cT, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'Q / J', cQ, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'ΔT / ℃', cD, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  const done = rec || (ui.manual && ui.on)
  const rows = [
    ['瓶①', RA, done ? (rec ? MAIN.I : ui.I) : 0, done ? (rec ? MAIN.Q1 : ui.Q1) : 0, done ? (rec ? MAIN.dT1 : ui.dT1) : 0],
    ['瓶②', RB, done ? (rec ? MAIN.I : ui.I) : 0, done ? (rec ? MAIN.Q2 : ui.Q2) : 0, done ? (rec ? MAIN.dT2 : ui.dT2) : 0],
  ]
  rows.forEach(([name, R, I, Q, dT], i) => {
    const yy = y + 57 + i * 17
    if (done) {
      rr(ctx, x + 11, yy - 9.4, w - 22, 13, 4)
      ctx.fillStyle = rec ? 'rgba(255,213,79,0.07)' : 'rgba(129,199,132,0.12)'
      ctx.fill()
    }
    txt(ctx, name, cN, yy, { color: done ? '#CFD8DC' : '#546E7A', fs: 8.6, weight: 800, align: 'center' })
    txt(ctx, f0(R), cR, yy, { color: done ? '#A5D6A7' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, done ? f2(I) : '—', cI, yy, { color: done ? '#7DD3FC' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, done ? f0(HEAT) : '—', cT, yy, { color: done ? '#CFD8DC' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, done ? f1(Q) : '—', cQ, yy, { color: done ? '#FFD54F' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, done ? f1(dT) : '—', cD, yy, { color: done ? (i === 0 ? '#A5D6A7' : '#FF8A80') : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
  })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 80); ctx.lineTo(x + w - 11, y + 80); ctx.stroke(); ctx.restore()
  const foot = rec
    ? `ΔT 比 = ${f2(MAIN.dT2 / MAIN.dT1)} = R₂/R₁ ⇒ 同 I、同 t 时 Q ∝ R`
    : '闭合开关并通电 300 s 后，两瓶读数记入本表（手动态按当前读数）'
  txt(ctx, foot, x + w / 2, y + 93, { color: rec ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 8.0, w - 22), weight: 900, align: 'center' })
  const hint2 = `Q₁ = I²R₁t、Q₂ = I²R₂t：R₂ = 2R₁ ⇒ Q₂ = 2Q₁`
  txt(ctx, hint2, x + w / 2, y + 104, { color: '#7DD3FC', fs: fitFs(ctx, hint2, 7.4, w - 22), weight: 700, align: 'center' })
  return y + h + 6
}

/** 步③：同一个瓶①的两次通电对照（按 step 门控） */
function tableCard3(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 112
  darkPanel(ctx, x, y, w, h)
  const n1 = step === 2 ? t >= TL2.P1 : true
  const n2 = step === 2 ? t >= TL2.P2 : true
  const title = `同一个瓶①（${RA} Ω）：只改电流，通电时间都是 ${HEAT} s`
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })

  const cN = x + 30, cI = x + 86, cT = x + 140, cQ = x + 196, cD = x + 258
  txt(ctx, '次', cN, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 't / s', cT, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'Q₁ / J', cQ, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  txt(ctx, 'ΔT₁ / ℃', cD, y + 34, { color: '#90A4AE', fs: 7.3, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  const live = ui.manual && ui.on ? (ui.phase === 0 ? 0 : 1) : -1
  const rows = [
    { name: '1', I: GUARD.I, Q: GUARD.Q1, dT: GUARD.dT1, on: n1 || live === 0 },
    { name: '2', I: MAIN.I, Q: MAIN.Q1, dT: MAIN.dT1, on: n2 || live === 1 },
  ]
  rows.forEach((r, i) => {
    const yy = y + 57 + i * 17
    if (r.on) {
      rr(ctx, x + 11, yy - 9.4, w - 22, 13, 4)
      ctx.fillStyle = live === i ? 'rgba(129,199,132,0.12)' : 'rgba(255,213,79,0.07)'
      ctx.fill()
    }
    txt(ctx, r.name, cN, yy, { color: r.on ? '#CFD8DC' : '#546E7A', fs: 8.6, weight: 800, align: 'center' })
    txt(ctx, r.on ? f2(r.I) : '—', cI, yy, { color: r.on ? '#7DD3FC' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, r.on ? f0(HEAT) : '—', cT, yy, { color: r.on ? '#CFD8DC' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, r.on ? f1(r.Q) : '—', cQ, yy, { color: r.on ? '#FFD54F' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
    txt(ctx, r.on ? f1(r.dT) : '—', cD, yy, { color: r.on ? '#FFB74D' : '#546E7A', fs: 9.0, weight: 900, align: 'center', font: MONO })
  })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 80); ctx.lineTo(x + w - 11, y + 80); ctx.stroke(); ctx.restore()
  const foot = n2
    ? `ΔT 比 ${f2(ISQ)} ≈ (${f2(IR)})² ⇒ 同 R、同 t 时 Q ∝ I²`
    : '两次都用「刚换的冷煤油」，初温都是 20 ℃，读出的 ΔT 才可比'
  txt(ctx, foot, x + w / 2, y + 93, { color: n2 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 8.0, w - 22), weight: 900, align: 'center' })
  const note = `I 只大 ${f2(IR)} 倍，Q 大 ${f2(ISQ)} 倍（不是 ${f2(IR)} 倍）`
  txt(ctx, note, x + w / 2, y + 104, { color: '#FF8A80', fs: fitFs(ctx, note, 7.4, w - 22), weight: 700, align: 'center' })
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
  y = methodCard(ctx, G, step, y)
  if (step === 1) {
    y = tableCard2(ctx, G, step, t, ui, y)
  } else if (step === 2) {
    y = tableCard3(ctx, G, step, t, ui, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '关键接法', [
      { t: '两段电阻丝串联在同一回路：I、t 相同，只有 R 不同', col: '#7DD3FC' },
      { t: '两支温度计测煤油升温（转换法），煤油须等质量同种', col: '#FFD54F' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '本实验的关键数据', [
      { t: `同 I、t：${f1(MAIN.dT1)} ℃ vs ${f1(MAIN.dT2)} ℃（比值 ${f2(riseRatio(MAIN))}）`, col: '#A5D6A7' },
      { t: `同 R、t：${f1(GUARD.dT1)} ℃ → ${f1(MAIN.dT1)} ℃（比值 ${f2(ISQ)}）`, col: '#7DD3FC' },
    ])
  }
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['焦耳定律：Q = I²Rt · 两瓶串联（I、t 相同）· 转换法看升温', '#66BB6A', true] : ['观察：两瓶怎么接？为什么必须串联？温度计读数说明什么？', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['开关断开：I = 0、ΔT = 0（不发热）', '#90A4AE', true]
    else if (ui.manual) rt = [`手动读数：I = ${f2(ui.I)} A · ΔT₁ = ${f1(ui.dT1)} ℃ · ΔT₂ = ${f1(ui.dT2)} ℃`, '#66BB6A', true]
    else if (t >= TL1.CONC) rt = [`ΔT₂/ΔT₁ = ${f2(MAIN.dT2 / MAIN.dT1)} = R₂/R₁ ⇒ Q ∝ R`, '#66BB6A', true]
    else rt = ['观察：两瓶哪个温度计升得快？快几倍？', '#FFD54F', false]
  } else if (step === 2) {
    if (!ui.on) rt = ['开关断开：I = 0、ΔT = 0（换冷煤油，初温回到 20 ℃）', '#90A4AE', true]
    else if (ui.manual) rt = [`手动读数：I = ${f2(ui.I)} A · ΔT₁ = ${f1(ui.dT1)} ℃`, '#66BB6A', true]
    else if (t >= TL2.CONC) rt = [`ΔT 比 ${f2(ISQ)} ≈ (I₂/I₁)² ⇒ 同 R、同 t 时 Q ∝ I²`, '#66BB6A', true]
    else rt = [`观察：第 ${ui.phase === 0 ? 1 : 2} 次通电，瓶①升温多少？` , '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? ['Q = I²Rt ｜ Q ∝ R、Q ∝ I²、Q ∝ t ｜ 温度 ≠ 热量', '#66BB6A', true] : ['处理数据：比 R → 比 I → 比 t → 得到 Q = I²Rt', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 6${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 6 ? '两瓶串联：I、t 相同，只有 R 不同' : '按顺序认识 6 件器材与接法', '#90A4AE'],
    ]
  }
  if (step === 1 || step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`瓶① ${RA} Ω / 瓶② ${RB} Ω`, '#FFD54F'])
    if (ui.on) {
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`t = ${f0(ui.simT)} s`, '#CFD8DC'])
      out.push([`ΔT₁ = ${f1(ui.dT1)} ℃`, '#FFB74D'])
      out.push([`ΔT₂ = ${f1(ui.dT2)} ℃`, '#FF8A80'])
    } else {
      out.push([posLabel(ui.r), '#90A4AE'])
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
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.0, capMaxW), weight: 700 })

  if (step === 3) {
    drawSummary(ctx, G, t)
  } else {
    const LG = loopGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
    drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx)
    const legY = Math.min(LG.yB + 54 * LG.s, G.stageBot - 2)
    drawLegend(ctx, G, legY, ui.on)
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
    { bright: 0.55, frac: 0.35, I: 0, f: 0.4, rays: false, tempA: 20, tempB: 20 }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function JouleLawScene() {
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
      if (ui.on) s.flow += dt * (20 + 40 * (ui.I / MAIN.I))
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
      ['实验方法', '控制变量', GOLD_D, '方法'],
      ['连接方式', '串联', '#1565C0', '串联'],
      ['测热量', '转换法', '#2E7D32', '转换'],
    ]
  } else if (step === 1 || step === 2) {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['瓶① ΔT₁', `${f1(ui.dT1)} ℃`, ui.dT1 > 0.05 ? GOLD_D : '#78909C', 'ΔT₁'],
      ['瓶② ΔT₂', `${f1(ui.dT2)} ℃`, ui.dT2 > 0.05 ? '#C62828' : '#78909C', 'ΔT₂'],
    ]
  } else {
    liveItems = [
      ['小电流升温', `${f1(GUARD.dT1)} ℃`, '#2E7D32', '小 I'],
      ['大电流升温', `${f1(MAIN.dT1)} ℃`, GOLD_D, '大 I'],
      ['热量比', `${f2(ISQ)} ≈ (${f2(IR)})²`, '#C62828', '倍数'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '探究焦耳定律'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物器材）。按「Tab2 开工体检」6 条：
       器材栏正名（小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计）+ 焦耳演示器口径写明（A/B 5Ω·10Ω）+ hint 落到本课操作 */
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
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。焦耳演示器有 A 组（5 Ω，A1/A2 两柱）和 B 组（10 Ω，B1/B2 两柱）两段电阻丝：把 A2 与 B1 用导线连起来，两组就串在同一回路里（电流相同、通电时间相同，只有电阻不同——正是比电阻的做法）。电流表接 0.6A 柱串联在电路中，滑变「一上一下」接入，闭合开关前把滑片移到阻值最大处。轻点开关通断，拖滑片改变电流；电流小发热慢、电流大发热快，双击焦耳演示器看两支温度计的示数（转换法）。同一组电阻改电流重做时，要等温度计回到室温，两次的初温和通电时间都一样，升温才可比——记住热量与电流是平方关系，不是一次方。"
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
              // 焦耳定律专用：A 组 5 Ω + B 组 10 Ω 两段发热电阻丝，各配一支温度计（1:1 教具；阻值见 hint）
              { type: 'jouleSet', name: '焦耳演示器 A/B', icon: thumb('jouleSet') },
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '探究焦耳定律' : '⚡ 探究焦耳定律 · Q = I²Rt'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '转换法看升温 · Q ∝ R、I²、t' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 探究实验</span>}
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
/* 样式（全幅场景画布 + 加宽侧栏，与 BulbPowerScene 同一套）              */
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