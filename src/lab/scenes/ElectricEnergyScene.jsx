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
import { symSwitch, symBulb, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'

/**
 * ElectricEnergyScene — 电功与电能表（电学第 6 项，沿用「简单电路 … 伏安法」暗场四步模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认识电能表（串联在干路，示数 5 位整数 + 1 位小数，铭牌 220 V 10(40) A 600 r/(kW·h)）
 *                  → ② 读数差：本月示数 4374.4 − 上月示数 4267.8 = 106.6 kW·h ≈ 3.84×10⁸ J，电费 59.70 元
 *                  → ③ 转数法测电功：只让电热水壶（1500 W）单独工作 20 min，铝盘转 n = 300 转 → W = n/N = 0.5 kW·h
 *                  → ④ 电功 W = UIt = Pt：220 V × 6.82 A × 1200 s ≈ 1.8×10⁶ J = 0.5 kW·h，与 n/N 一致；易错
 *                  画布可点击开关 S₁ / S₂ 通断、点击按钮切换用电器；手动交互不劫持自动演示（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材）；本项按「Tab2 开工体检」诊断：器材栏正名「灵敏电流计 / 电流表 / 电阻 5Ω」+ hint 落到本课
 */

/* ==================== 口径：全部由 CFG / 铭牌派生 ==================== */
const U = CFG.MAINS_V                // 220 V（市电有效值，按直流等效建模，与引擎同口径）
const N_KWH = 600                    // 电能表铭牌常数：600 r/(kW·h)（与 Tab2 电能表铭牌贴纸 600 r/kWh 同口径）
const RATED_I = 10                   // 铭牌标定电流 10 A（最大 40 A）
const MAX_I = 40
const PRICE = 0.56                   // 电价 元/(kW·h)（本地演示取值）
const J_PER_KWH = 3.6e6              // 1 kW·h = 3.6×10⁶ J
const LAMP = { k: 'lamp', name: '白炽灯', P: 100 }   // 本地常量：白炽灯 100 W（CFG 无此项，与旧版一致）
const APPS = [
  { k: 'washer', name: '洗衣机', P: CFG.APPLIANCE_W.washer },         // 500 W
  { k: 'riceCooker', name: '电饭煲', P: CFG.APPLIANCE_W.riceCooker },  // 800 W
  { k: 'kettle', name: '电热水壶', P: CFG.APPLIANCE_W.kettle },        // 1500 W
]
const APP_DEFAULT = 2                // 自动演示用 电热水壶 1500 W
const W_LAST = 4267.8                // 上月示数 kW·h
const W_THIS = 4374.4                // 本月示数 kW·h
const W_DIFF = Math.round((W_THIS - W_LAST) * 10) / 10          // 106.6 kW·h
const W_DIFF_J = W_DIFF * J_PER_KWH                             // 3.8376×10⁸ J
const FEE_MONTH = W_DIFF * PRICE                                // 59.696 → 59.70 元
const T_RUN = 20 * 60                // 通电时间 20 min = 1200 s
const RATE = 120                     // 演示倍速：1 s 演示 ↔ 120 s 用电
const P_MAX = LAMP.P + APPS[APP_DEFAULT].P                      // 1600 W
const I_MAX = P_MAX / U                                         // 7.27 A
const revTargetOf = (P) => N_KWH * (P / 1000) * (T_RUN / 3600)  // 600 r/(kW·h) × W(kW·h)；1500 W → 300 转

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const fk = (v) => (Math.abs(v - Math.round(v * 10) / 10) < 1e-9 ? v.toFixed(1) : v.toFixed(2))
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹']
function pow10(n) { return '10' + String(n).split('').map((d) => SUP[+d]).join('') }
function sciStr(v, d = 2) {
  if (!(v > 0)) return '0'
  const e = Math.floor(Math.log10(v))
  const m = v / Math.pow(10, e)
  return `${m.toFixed(d)}×${pow10(e)}`
}
/** 示数 → 6 位数字（5 位整数 + 1 位小数；带前导 0，像真表窗口） */
function meterDigits(v) {
  const s = String(Math.floor(Math.max(0, v) * 10 + 1e-6)).padStart(6, '0').slice(-6)
  return s.split('')
}

/* ==================== 时间轴 ==================== */
const DUR = [10.2, 11.2, 12.4, 9.0]
const TL0 = { P: [0.7, 2.0, 3.4, 4.8, 6.2], SUM: 7.8 }
const TL1 = { A: 0.6, ROLL0: 0.8, ROLL1: 5.4, B: 5.8, W: 6.6, J: 7.6, FEE: 8.6, CONC: 9.6 }
const TL2 = { CLOSE: 0.6, CLOSE1: 0.85, T0: 0.85, T1: 10.85, CONC: 11.5 }
const TL3 = { A: 0.7, B: 2.4, C: 4.0, WARN: 5.4, CONC: 7.0 }

const TOP_TITLE = [
  '① 认识电能表：串联在干路，读示数、认铭牌 220 V 10(40) A 600 r/(kW·h)',
  '② 电能表读数：本月示数 − 上月示数 = 这段时间消耗的电能',
  '③ 转数法测电功：只让一个用电器单独工作，W = n / N',
  '④ 电功 W = UIt：电流做了多少功，就消耗多少电能',
]
const STEPS = [
  { short: '① 认电能表' },
  { short: '② 读数差' },
  { short: '③ 转数法' },
  { short: '④ W = UIt' },
]
const CHIPS = [
  [`市电 ${U} V 50 Hz`, `电能表 ${N_KWH} r/(kW·h)`, '1 kW·h = 3.6×10⁶ J', `电价 ${f2(PRICE)} 元/(kW·h)`],
  [`上月 ${f1(W_LAST)}`, `本月 ${f1(W_THIS)}`, `电价 ${f2(PRICE)} 元/(kW·h)`],
  [`电能表 ${N_KWH} r/(kW·h)`, `${APPS[APP_DEFAULT].name} ${APPS[APP_DEFAULT].P} W`, '1 s 演示 ↔ 120 s 用电'],
  ['W = UIt', 'W = Pt', '1 kW·h = 3.6×10⁶ J'],
]
function elName(i, app) {
  return ['进户线 220 V', '电能表', '开关 S₁、S₂', `白炽灯 ${LAMP.P} W`, `${app.name} ${app.P} W`][i]
}

const STEP_CANVAS = [
  [
    '家庭电路：火线 L → 电能表 → 用电器支路 → 零线 N，电能表串联在干路（1、2 进线，3、4 出线）',
    `电能表铭牌 ${U} V ${RATED_I}(${MAX_I}) A ${N_KWH} r/(kW·h)：每消耗 1 kW·h 电能，铝盘转 ${N_KWH} 转`,
    `两条用电器支路并联：白炽灯 ${LAMP.P} W、${APPS[APP_DEFAULT].name} ${APPS[APP_DEFAULT].P} W，各有开关 S₁、S₂`,
    '示数 5 位整数 + 1 位小数（红框），单位 kW·h（度）；1 kW·h = 3.6×10⁶ J',
  ],
  [
    '电能表的示数：前 5 位是整数位，最后一位（红框）是小数位，单位 kW·h',
    `上月示数 W₁ = ${f1(W_LAST)} kW·h，本月示数 W₂ = ${f1(W_THIS)} kW·h（示数器滚动）`,
    `W = W₂ − W₁ = ${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h —— 本月消耗的电能`,
    `${f1(W_DIFF)} kW·h = ${f1(W_DIFF)} × 3.6×10⁶ J = ${sciStr(W_DIFF_J)} J；电费 = ${f1(W_DIFF)} × ${f2(PRICE)} = ${f2(FEE_MONTH)} 元`,
  ],
  [
    `只让${APPS[APP_DEFAULT].name}（${APPS[APP_DEFAULT].P} W）单独工作：闭合 S₂，铝盘转动，转数 n 从 0 开始数`,
    `通电 20 min（演示 ×120 加速）：铝盘转 n = ${revTargetOf(APPS[APP_DEFAULT].P)} 转，示数 ${f1(W_THIS)} → ${f1(W_THIS + revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)}`,
    `W = n/N = ${revTargetOf(APPS[APP_DEFAULT].P)}/${N_KWH} = ${fk(revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)} kW·h = ${sciStr((revTargetOf(APPS[APP_DEFAULT].P) / N_KWH) * J_PER_KWH, 1)} J`,
    `验证：W = Pt = ${f2(APPS[APP_DEFAULT].P / 1000)} kW × (20/60) h = ${fk(APPS[APP_DEFAULT].P / 1000 * T_RUN / 3600)} kW·h —— 转数法与 W = Pt 结果一致`,
  ],
  [
    '电功：电流所做的功 W = UIt；电压 U、电流 I、通电时间 t 三者相乘',
    `电热水壶：U = ${U} V，P = ${APPS[APP_DEFAULT].P} W → I = P/U ≈ ${f2(APPS[APP_DEFAULT].P / U)} A；t = 20 min = ${T_RUN} s`,
    `W = UIt = ${U} × ${f2(APPS[APP_DEFAULT].P / U)} × ${T_RUN} ≈ 1.80×10⁶ J = 0.5 kW·h（与 n/N、Pt 一致）`,
    '易错：示数末位是小数位；电能表测的是电功不是功率；1 kW·h = 3.6×10⁶ J；W = UIt 中 t 用秒',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '认识**电能表**的示数与铭牌，会用**两次读数之差**算消耗的电能，会用**转数法** `W = n/N` 测电功，会用 `W = UIt` 计算电功并算电费。',
  principle: [
    '**① 电能表**：测量用电器在一段时间内消耗的**电能（电功）**。表**串联在干路**：1、2 进线，3、4 出线。',
    '**② 读数**：示数以 `kW·h`（度）为单位，**最后一位是小数位**；`W = W₂ − W₁`（本月示数 − 上月示数）。',
    `**③ 转数法**：铭牌 ${N_KWH} r/(kW·h) 表示每消耗 1 kW·h 电能铝盘转 ${N_KWH} 转 → \`W = n/N\`（kW·h）。`,
    `**④ 电功**：\`W = UIt\`；功率 P = UI 不变时 \`W = Pt\`。家庭电路 U = ${U} V，电热水壶 ${APPS[APP_DEFAULT].P} W → I = P/U ≈ ${f2(APPS[APP_DEFAULT].P / U)} A，20 min 耗电 W = 0.5 kW·h = 1.8×10⁶ J。`,
    '**⑤ 单位**：`1 kW·h = 1 kW × 1 h = 1000 W × 3600 s = 3.6×10⁶ J`；电费 = 用电度数（kW·h）× 电价。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：进户线（${U} V 50 Hz，火线 L / 零线 N）、单相电能表（${U} V ${RATED_I}(${MAX_I}) A ${N_KWH} r/(kW·h)）、白炽灯（${LAMP.P} W）、用电器（洗衣机 ${CFG.APPLIANCE_W.washer} W / 电饭煲 ${CFG.APPLIANCE_W.riceCooker} W / 电热水壶 ${CFG.APPLIANCE_W.kettle} W）、开关 S₁、S₂。`,
    '**② Tab2（自己动手）**：交流电源、电能表、空气开关、面板开关、三孔插座、洗衣机、电热水壶、电饭煲、电暖器，以及电池组、灯泡、开关、电阻 5Ω、滑变、电流表、灵敏电流计、电压表，自由选取搭建。',
    `**③ 铭牌口径**：电能表 ${U} V ${RATED_I}(${MAX_I}) A 50 Hz ${N_KWH} r/(kW·h)（与 Tab2 电能表铭牌 600 r/kWh 同口径）；家用电器功率取引擎 CFG.APPLIANCE_W。`,
    `**④ 局部取值**：白炽灯 ${LAMP.P} W、电价 ${f2(PRICE)} 元/(kW·h) 为本地演示取值；1 kW·h = ${J_PER_KWH.toExponential(1).replace('e+6', '×10⁶')} J；电能表与电热水壶按等效纯电阻模型。`,
  ].join('\n'),
  steps: [
    [
      `点「▶ 演示」：依次点亮 5 件器材 —— **进户线（${U} V）→ 电能表 → 开关 → 白炽灯（${LAMP.P} W）→ ${APPS[APP_DEFAULT].name}（${APPS[APP_DEFAULT].P} W）**。`,
      '看清接法：**电能表串联在干路**（1、2 进线，3、4 出线）；两条用电器支路**并联**在火线 L 与零线 N 之间。',
      `读铭牌：**${U} V ${RATED_I}(${MAX_I}) A ${N_KWH} r/(kW·h)** —— 额定电压 ${U} V；标定电流 ${RATED_I} A、最大 ${MAX_I} A；每消耗 1 kW·h 电能，铝盘转 ${N_KWH} 转。`,
      '读示数：5 位整数 + 1 位小数（红框），单位 kW·h（度）；`1 kW·h = 3.6×10⁶ J`。',
    ],
    [
      `点「▶ 演示」：抄下**上月示数 W₁ = ${f1(W_LAST)} kW·h**，示数器滚动后抄下**本月示数 W₂ = ${f1(W_THIS)} kW·h**（末位是小数）。`,
      `本月消耗的电能：**W = W₂ − W₁ = ${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h**。`,
      `换算成焦耳：**W = ${f1(W_DIFF)} × 3.6×10⁶ J = ${sciStr(W_DIFF_J)} J**。`,
      `算电费：电价 ${f2(PRICE)} 元/(kW·h) → **电费 = ${f1(W_DIFF)} × ${f2(PRICE)} = ${f2(FEE_MONTH)} 元**。`,
    ],
    [
      `点「▶ 演示」：只让**${APPS[APP_DEFAULT].name}（${APPS[APP_DEFAULT].P} W）单独工作**，闭合 S₂，观察铝盘转动、转数 n 增加。`,
      `通电 20 min，铝盘转 **n = ${revTargetOf(APPS[APP_DEFAULT].P)} 转** → **W = n/N = ${revTargetOf(APPS[APP_DEFAULT].P)}/${N_KWH} = ${fk(revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)} kW·h**。`,
      `验证：W = Pt = ${f2(APPS[APP_DEFAULT].P / 1000)} kW × (20/60) h = **${fk(APPS[APP_DEFAULT].P / 1000 * T_RUN / 3600)} kW·h**，两种算法一致；示数从 ${f1(W_THIS)} 走到 **${f1(W_THIS + revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)}**。`,
      `换算：0.5 kW·h = **1.8×10⁶ J**；电费 = 0.5 × ${f2(PRICE)} = 0.28 元。（可点开关通断、点下方按钮换用电器）`,
    ],
    [
      '电功公式：**W = UIt**；用电器的功率 P = UI 不变时，**W = Pt**。',
      `代入电热水壶：U = ${U} V，P = ${APPS[APP_DEFAULT].P} W → I = P/U ≈ ${f2(APPS[APP_DEFAULT].P / U)} A，t = 20 min = ${T_RUN} s。`,
      `W = UIt = ${U} V × ${f2(APPS[APP_DEFAULT].P / U)} A × ${T_RUN} s ≈ 1.80×10⁶ J；W = Pt = ${APPS[APP_DEFAULT].P} W × ${T_RUN} s = 1.8×10⁶ J = 0.5 kW·h ✓。`,
      '电能表测的是**消耗的电能（电功）**，不是功率；读数差、转数法、W = UIt 三种算法结果一致。',
    ],
  ],
  notes: [
    [
      '**电能表串联在干路**：1、2 进线（火 L、零 N），3、4 出线；接反或接成并联会烧表——现实中严禁自行接线。',
      '读示数时**最后一位是小数位**（0.1 kW·h），不能当成整数位来读。',
      `铭牌 ${N_KWH} r/(kW·h) 表示「每消耗 1 kW·h 铝盘转 ${N_KWH} 转」，不是「转 ${N_KWH} 圈用 1 J」。`,
    ],
    [
      '两次读数要**在同一时刻抄表**（如月末抄表），单位都是 kW·h；相减得本月用电。',
      '单位换算：**1 kW·h = 3.6×10⁶ J**，不是 3.6×10³ J；大数用科学记数法。',
      `电价 ${f2(PRICE)} 元/(kW·h) 是本地演算取值；电费 = 用电度数 × 单价。`,
    ],
    [
      '转数法要求**只让一个用电器单独工作**（其他用电器全部断开），否则 n 是多个用电器共同消耗的。',
      `\`W = n/N\` 中 n 是**铝盘转过的圈数**，N 是铭牌上的**每千瓦时转数**（${N_KWH} r/(kW·h)），别把 N 当成 n。`,
      '`W = n/N` 算出的单位是 **kW·h**，再乘 3.6×10⁶ 得 J；示数变化 = n/N。',
    ],
    [
      '`W = UIt` 中 t 必须用**秒**（20 min = 1200 s），U、I、t 三个量必须对应**同一用电器、同一段时间**。',
      '`W = Pt` 只在功率 P 不变时成立；`W = I²Rt`、`W = U²t/R` 只适用于**纯电阻**用电器（电热水壶按纯电阻模型）。',
      '易错：把示数 4374.4 读成 43744；把电功说成电功率；把 106.6 kW·h 换算成 J 时漏乘 3.6×10⁶。',
    ],
  ],
  conclusion: [
    '电能表测量用电器消耗的**电能（电功）**，串联在干路，示数单位 kW·h（度）；**1 kW·h = 3.6×10⁶ J**。',
    `本月用电 **W = W₂ − W₁ = ${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h = ${sciStr(W_DIFF_J)} J**，电费 ${f2(FEE_MONTH)} 元。`,
    `转数法测电功：**W = n/N = ${revTargetOf(APPS[APP_DEFAULT].P)}/${N_KWH} = ${fk(revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)} kW·h = 1.8×10⁶ J**（电热水壶 ${APPS[APP_DEFAULT].P} W 工作 20 min）。`,
    '电功 **W = UIt = Pt = 1.8×10⁶ J = 0.5 kW·h**；读数差、转数法、W = UIt 三种算法结果一致。',
  ],
  primaryIdle: ['▶ 演示：认识电能表与接法', '▶ 演示：抄表读数，算本月用电', '▶ 演示：转数法测电功 W = n/N', '▶ 演示：电功 W = UIt 与易错'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：市电 U = ${U} V 50 Hz（CFG.MAINS_V，按直流等效）；电能表铭牌 ${U} V ${RATED_I}(${MAX_I}) A 50 Hz ${N_KWH} r/(kW·h)，串联在干路（1、2 进线，3、4 出线）；白炽灯 ${LAMP.P} W；用电器功率取 CFG.APPLIANCE_W（洗衣机 ${CFG.APPLIANCE_W.washer} W、电饭煲 ${CFG.APPLIANCE_W.riceCooker} W、电热水壶 ${CFG.APPLIANCE_W.kettle} W，按等效纯电阻 R = U²/P）；电价 ${f2(PRICE)} 元/(kW·h)，1 kW·h = 3.6×10⁶ J。读数差：${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h = ${sciStr(W_DIFF_J)} J，电费 ${f2(FEE_MONTH)} 元；转数法：电热水壶 ${APPS[APP_DEFAULT].P} W 工作 20 min（演示 ×${RATE} 加速）→ n = ${revTargetOf(APPS[APP_DEFAULT].P)} 转 → W = n/N = 0.5 kW·h = 1.8×10⁶ J，示数 ${f1(W_THIS)} → ${f1(W_THIS + 0.5)}；W = UIt = ${U} V × ${f2(APPS[APP_DEFAULT].P / U)} A × ${T_RUN} s ≈ 1.80×10⁶ J。画面可点击开关 S₁、S₂，点击按钮切换用电器（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：U=${U} V · 电表 ${N_KWH} r/(kW·h) · 壶 ${APPS[APP_DEFAULT].P} W`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十八章 电功率 · 第 1 节 电能 电功（电功与电能表）'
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

/** 家庭电路回路几何：上边 = 电能表（串联在干路）、左竖 = 进户线（220 V 交流电源）、右竖 = 火线 L、
 *  两条并联支路：yA 白炽灯（S₁）、yB 用电器（S₂）；支路下方 3 个用电器切换按钮 */
function hmGeom(G) {
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 34
  const availH = availBot - availTop
  let loopW = Math.min(G.stageW - 12, 352)
  let s = 1, loopH = 1
  for (; loopW >= 220; loopW -= 6) {
    s = Math.max(0.72, Math.min(1.08, loopW / 320))
    loopH = Math.round(190 * s)
    if (loopH + 112 * s <= availH) break
  }
  const span = loopH + 110 * s
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 34 * s
  const yA = yT + 96 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2, xR = G.cx + loopW / 2
  const MW = 168 * s, MH = 62 * s
  const mx = G.cx
  const srcR = 14 * s, srcY = yT + 46 * s
  const swX = xR - loopW * 0.22
  const ldX = xL + loopW * 0.40
  const hSw = symHalf('switch', s)
  const hBulb = symHalf('bulb', s)
  const ldW = 66 * s, ldH = 28 * s
  const chipY = yB + 32 * s, chipH = 18 * s
  const chipGap = 4 * s
  const chipW = Math.min(94 * s, (loopW - 12 * s - chipGap * 2) / 3)
  const chipsX0 = G.cx - (chipW * 3 + chipGap * 2) / 2
  return { loopW, s, xL, xR, yT, yA, yB, mx, MW, MH, srcY, srcR, swX, ldX, hSw, hBulb, ldW, ldH, chipY, chipH, chipW, chipGap, chipsX0 }
}

/* ==================== 状态机 ==================== */
/** 纯函数：给出某步某时刻的全部状态量。user = S.current（sw1 / sw2 / load / mRevs 为手动字段） */
function stateOf(step, t, u) {
  const manual = u.sw1 !== null || u.sw2 !== null || u.load !== null
  const load = u.load !== null ? u.load : APP_DEFAULT
  const app = APPS[load]
  let on1 = false, on2 = false, revs = 0, wShow = W_LAST, rollK = 0, rolling = false, tSim = 0
  if (step === 0) {
    on1 = manual ? u.sw1 === true : false
    on2 = manual ? u.sw2 === true : false
    revs = manual ? u.mRevs : 0
    wShow = W_LAST + revs / N_KWH
  } else if (step === 1) {
    rollK = smooth(clamp01((t - TL1.ROLL0) / (TL1.ROLL1 - TL1.ROLL0)))
    wShow = W_LAST + W_DIFF * rollK
    rolling = t >= TL1.ROLL0 && t <= TL1.ROLL1 + 0.25
  } else if (step === 2) {
    on1 = manual ? u.sw1 === true : false
    on2 = manual ? u.sw2 === true : t >= TL2.CLOSE1
    revs = manual ? u.mRevs : revTargetOf(app.P) * clamp01((t - TL2.T0) / (TL2.T1 - TL2.T0))
    wShow = W_THIS + revs / N_KWH
    tSim = manual ? (app.P > 0 ? (RATE * 50 * u.mRevs) / app.P : 0) : T_RUN * clamp01((t - TL2.T0) / (TL2.T1 - TL2.T0))
  }
  const I1 = on1 ? LAMP.P / U : 0
  const I2 = on2 ? app.P / U : 0
  const I = I1 + I2
  const P = (on1 ? LAMP.P : 0) + (on2 ? app.P : 0)
  return { manual, load, app, on1, on2, on: on1 || on2, I1, I2, I, P, revs, wShow, rollK, rolling, tSim }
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
function dotsAlong(ctx, pts, { gap, phase, color, r, alpha = 1 }) {
  const total = pathLen(pts)
  if (total < 4) return
  const off = ((phase % gap) + gap) % gap
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (let s = off; s < total; s += gap) {
    const p = samplePath(pts, s)
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2)
    ctx.fill()
  }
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

/* 公共：底部流动光点图例（交流电不标方向） */
function drawLegendAC(ctx, G, y1, on) {
  const lx = G.x0 + Math.max(6, (G.stageW - 280) / 2)
  const s1 = '流动光点：该支路有电流通过（交流 50 Hz，方向不断改变，不标箭头）'
  const s2 = '红色读数：电能表示数（kW·h）· 红框数字是小数位'
  const fs = Math.min(7.8, fitFs(ctx, s1, 7.8, G.stageW - 26))
  ctx.save()
  ctx.fillStyle = on ? '#4FC3F7' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 1, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = '#EF5350'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 16, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 14, y1, { color: on ? '#81D4FA' : '#78909C', fs, weight: 800 })
  txt(ctx, s2, lx + 14, y1 + 15, { color: '#FF8A80', fs, weight: 800 })
}

/* ==================== 交流电源符号（暗场） ==================== */
function drawACSym(ctx, cx, cy, r, ink) {
  ctx.save()
  ctx.fillStyle = '#0E1A2E'
  ctx.strokeStyle = ink
  ctx.lineWidth = 2.0
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
  ctx.lineWidth = 1.7
  ctx.beginPath()
  for (let i = 0; i <= 32; i++) {
    const u = i / 32
    const px = cx - r * 0.66 + r * 1.32 * u
    const py = cy - Math.sin(u * Math.PI * 4) * r * 0.38
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py)
  }
  ctx.stroke()
  ctx.restore()
}

/* ==================== 电能表（回路中的表框：示数窗 + 铝盘 + 铭牌） ==================== */
function drawMeterBox(ctx, mx, yT, MW, MH, s, o) {
  const { kwh, on, ang } = o
  const x = mx - MW / 2, y = yT - MH / 2
  rr(ctx, x, y, MW, MH, 6 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.strokeStyle = on ? '#7DD3FC' : '#90A4AE'; ctx.lineWidth = 1.6 * s
  ctx.stroke()
  /* 示数窗：6 位（5 位整数 + 1 位小数红框） */
  const ds = meterDigits(kwh)
  const cw = 16 * s, gap = 2.2 * s
  const total = 6 * cw + 5 * gap
  const dx0 = x + 9 * s
  const dy0 = y + 7 * s, dh = 17 * s
  for (let i = 0; i < 6; i++) {
    const bx = dx0 + i * (cw + gap)
    rr(ctx, bx, dy0, cw, dh, 2.4 * s)
    ctx.fillStyle = i === 5 ? '#3A1418' : '#0B1220'; ctx.fill()
    ctx.strokeStyle = i === 5 ? '#EF5350' : 'rgba(144,164,174,0.5)'; ctx.lineWidth = 0.9 * s; ctx.stroke()
    txt(ctx, ds[i], bx + cw / 2, dy0 + dh / 2 + 0.5, { color: i === 5 ? '#FF8A80' : '#E6EEF5', fs: 11.6 * s, weight: 900, align: 'center', font: MONO })
  }
  txt(ctx, 'kW·h', dx0 + total + 5 * s, dy0 + dh / 2 + 0.5, { color: '#90A4AE', fs: 7.4 * s, weight: 800 })
  /* 铝盘 + 铭牌 */
  const cx0 = x + 20 * s, cy0 = y + MH - 17 * s, r0 = 9.2 * s
  ctx.save()
  ctx.beginPath(); ctx.arc(cx0, cy0, r0, 0, Math.PI * 2)
  ctx.fillStyle = on ? '#123047' : '#0B1220'; ctx.fill()
  ctx.strokeStyle = on ? '#7DD3FC' : '#607D8B'; ctx.lineWidth = 1.4 * s; ctx.stroke()
  ctx.translate(cx0, cy0); ctx.rotate(ang)
  ctx.strokeStyle = on ? '#FF8A80' : '#78909C'; ctx.lineWidth = 1.8 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r0 * 0.72, 0); ctx.stroke()
  ctx.restore()
  txt(ctx, `${N_KWH} r/(kW·h)`, x + 36 * s, cy0 - 5.5 * s, { color: '#B0BEC5', fs: 7.8 * s, weight: 800 })
  txt(ctx, `${U} V ${RATED_I}(${MAX_I}) A 50 Hz`, x + 36 * s, cy0 + 6.5 * s, { color: '#78909C', fs: 7.0 * s, weight: 700 })
}

/* ① 认器材：高亮框（0 进户线 → 1 电能表 → 2 开关 → 3 白炽灯 → 4 用电器） */
function hlShapes(HM, i) {
  const { s, xL, yT, yA, yB, mx, MW, MH, srcY, srcR, swX, ldX, hSw, hBulb, ldW, ldH } = HM
  if (i === 0) return [{ circ: [xL, srcY, srcR + 10 * s] }]
  if (i === 1) return [{ rect: [mx - MW / 2 - 9 * s, yT - MH / 2 - 8 * s, MW + 18 * s, MH + 16 * s] }]
  if (i === 2) return [
    { rect: [swX - hSw - 8 * s, yA - 20 * s, (hSw + 8 * s) * 2, 44 * s] },
    { rect: [swX - hSw - 8 * s, yB - 20 * s, (hSw + 8 * s) * 2, 44 * s] },
  ]
  if (i === 3) return [{ circ: [ldX, yA, hBulb + 6 * s] }]
  return [{ rect: [ldX - ldW / 2 - 8 * s, yB - ldH / 2 - 7 * s, ldW + 16 * s, ldH + 11 * s] }]
}

/* ==================== 舞台（步 ①③）：家庭电路 ==================== */
function drawHomeStage(ctx, G, HM, step, t, ui, hlIdx) {
  const { loopW, s, xL, xR, yT, yA, yB, mx, MW, MH, srcY, srcR, swX, ldX, hSw, hBulb, ldW, ldH, chipY, chipH, chipW, chipGap, chipsX0 } = HM
  const lw = 2.0 + 0.9 * s
  const on = ui.on
  const wMain = on ? '#38BDF8' : '#546E7A'
  const wA = ui.on1 ? '#38BDF8' : '#546E7A'
  const wB = ui.on2 ? '#38BDF8' : '#546E7A'

  /* 干路：左竖（进户线，含交流电源缺口）→ 上边（电能表）→ 右竖（火线 L） */
  ctx.save()
  ctx.strokeStyle = wMain; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yT); ctx.lineTo(mx - MW / 2, yT)
  ctx.moveTo(mx + MW / 2, yT); ctx.lineTo(xR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, srcY - srcR)
  ctx.moveTo(xL, srcY + srcR); ctx.lineTo(xL, yB)
  ctx.moveTo(xR, yT); ctx.lineTo(xR, yB)
  ctx.stroke()
  ctx.restore()

  /* 支路一（白炽灯 S₁） */
  ctx.save()
  ctx.strokeStyle = wA; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (ui.on1) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xR, yA); ctx.lineTo(swX + hSw, yA)
  ctx.moveTo(swX - hSw, yA); ctx.lineTo(ldX + hBulb, yA)
  ctx.moveTo(ldX - hBulb, yA); ctx.lineTo(xL, yA)
  ctx.stroke()
  ctx.restore()

  /* 支路二（用电器 S₂） */
  ctx.save()
  ctx.strokeStyle = wB; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (ui.on2) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xR, yB); ctx.lineTo(swX + hSw, yB)
  ctx.moveTo(swX - hSw, yB); ctx.lineTo(ldX + ldW / 2, yB)
  ctx.moveTo(ldX - ldW / 2, yB); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 节点小圆点 */
  const jd = (x, y, col) => { ctx.save(); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 2.6 * s, 0, Math.PI * 2); ctx.fill(); ctx.restore() }
  jd(xR, yA, ui.on1 ? '#38BDF8' : '#78909C')
  jd(xL, yA, ui.on1 ? '#38BDF8' : '#78909C')
  jd(xR, yB, ui.on2 ? '#38BDF8' : '#78909C')

  /* 火线 / 零线色标（放在回路内侧，避免被画布右缘裁掉） */
  txt(ctx, '火线 L', xR - 7 * s, yT + 15 * s, { color: '#EF9A9A', fs: 8.2 * s, weight: 900, align: 'right' })
  txt(ctx, '零线 N', xL + 8 * s, yA - 8 * s, { color: '#90CAF9', fs: 8.2 * s, weight: 900 })

  /* 交流电源符号 + 标注 */
  drawACSym(ctx, xL, srcY, srcR, on ? '#7DD3FC' : '#90A4AE')
  txt(ctx, `${U} V`, xL + srcR + 7 * s, srcY - 5.5 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: 8.4 * s, weight: 900 })
  txt(ctx, '50 Hz', xL + srcR + 7 * s, srcY + 6.5 * s, { color: '#90A4AE', fs: 7.6 * s, weight: 800 })

  /* 电能表 */
  drawMeterBox(ctx, mx, yT, MW, MH, s, { kwh: ui.wShow, on, ang: G._disc || 0 })

  /* 表下两行说明 */
  if (step === 0) {
    const l1 = `1、2 进线 · 3、4 出线（串联在干路）`
    txt(ctx, l1, mx, yT + MH / 2 + 14 * s, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.0 * s, loopW * 0.86), weight: 900, align: 'center' })
    const l2 = `示数单位 kW·h（度）· 1 kW·h = 3.6×10⁶ J`
    txt(ctx, l2, mx, yT + MH / 2 + 27 * s, { color: '#90A4AE', fs: fitFs(ctx, l2, 7.4 * s, loopW * 0.9), weight: 700, align: 'center' })
  } else {
    const n = Math.floor(ui.revs + 1e-6)
    const l1 = `铝盘转数 n = ${n} 转`
    txt(ctx, l1, mx, yT + MH / 2 + 15 * s, { color: on ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, l1, 9.6 * s, loopW * 0.8, MONO, 900), weight: 900, align: 'center', font: MONO })
    const l2 = on ? `电能表示数 ${f1(ui.wShow)} kW·h` : '开关断开：铝盘不转、示数不走'
    txt(ctx, l2, mx, yT + MH / 2 + 29 * s, { color: on ? '#A5D6A7' : '#78909C', fs: fitFs(ctx, l2, 7.8 * s, loopW * 0.9), weight: 800, align: 'center' })
  }

  /* 流动光点（交流电只表示「有电流通过」，不标方向） */
  if (on) {
    const ph = G._flow || 0
    const mpts = [{ x: xL, y: srcY }, { x: xL, y: yT }, { x: xR, y: yT }, { x: xR, y: yB }]
    dotsAlong(ctx, mpts, { gap: 26, phase: ph, color: '#4FC3F7', r: 2.0 * s, alpha: 0.9 })
    if (ui.on1) dotsAlong(ctx, [{ x: xR, y: yA }, { x: xL, y: yA }], { gap: 24, phase: ph + 6, color: '#4FC3F7', r: 2.0 * s, alpha: 0.9 })
    if (ui.on2) dotsAlong(ctx, [{ x: xR, y: yB }, { x: xL, y: yB }], { gap: 24, phase: ph + 11, color: '#4FC3F7', r: 2.0 * s, alpha: 0.9 })
  }

  /* 支路一：白炽灯 100 W */
  if (ui.on1) {
    ctx.save()
    const gg = ctx.createRadialGradient(ldX, yA, 2 * s, ldX, yA, 30 * s)
    gg.addColorStop(0, 'rgba(255,213,79,0.42)'); gg.addColorStop(1, 'rgba(255,213,79,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.arc(ldX, yA, 30 * s, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
  symBulb(ctx, ldX, yA, { scale: s, ink: ui.on1 ? '#FFE082' : '#90A4AE', fill: ui.on1 ? 'rgba(255,213,79,0.30)' : '#0E1A2E' })
  const bulbLab = `白炽灯 ${LAMP.P} W ｜ I₁ = ${f2(ui.I1)} A`
  txt(ctx, bulbLab, ldX, yA + 24 * s, { color: ui.on1 ? '#FFE082' : '#90A4AE', fs: fitFs(ctx, bulbLab, 8.0 * s, loopW * 0.48), weight: 800, align: 'center' })

  /* 支路二：用电器（框 + 名称 + 功率；下方电流 / 电阻） */
  rr(ctx, ldX - ldW / 2, yB - ldH / 2, ldW, ldH, 5 * s)
  ctx.fillStyle = '#0E1A2E'; ctx.fill()
  ctx.strokeStyle = ui.on2 ? '#FFE082' : '#90A4AE'; ctx.lineWidth = 1.6 * s; ctx.stroke()
  txt(ctx, ui.app.name, ldX, yB - 4.0 * s, { color: ui.on2 ? '#FFE082' : '#CFD8DC', fs: fitFs(ctx, ui.app.name, 8.8 * s, ldW - 8 * s), weight: 900, align: 'center' })
  txt(ctx, `${ui.app.P} W`, ldX, yB + 6.8 * s, { color: ui.on2 ? '#FFD54F' : '#90A4AE', fs: 7.8 * s, weight: 800, align: 'center', font: MONO })
  const appLab = `I₂ = ${f2(ui.I2)} A · R = ${f1((U * U) / ui.app.P)} Ω`
  txt(ctx, appLab, ldX, yB + 24 * s, { color: ui.on2 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, appLab, 7.8 * s, loopW * 0.5), weight: 800, align: 'center' })

  /* 两只开关 + 标注 */
  symSwitch(ctx, swX, yA, { closed: ui.on1, scale: s, ink: ui.on1 ? '#A5D6A7' : '#B0BEC5' })
  txt(ctx, `S₁ ${ui.on1 ? '闭合' : '断开'}`, swX, yA + 22 * s, { color: ui.on1 ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })
  symSwitch(ctx, swX, yB, { closed: ui.on2, scale: s, ink: ui.on2 ? '#A5D6A7' : '#B0BEC5' })
  txt(ctx, `S₂ ${ui.on2 ? '闭合' : '断开'}`, swX, yB + 22 * s, { color: ui.on2 ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  /* 用电器切换按钮（三个，可点） */
  APPS.forEach((a, i) => {
    const bx = chipsX0 + i * (chipW + chipGap)
    const active = ui.load === i
    rr(ctx, bx, chipY, chipW, chipH, chipH / 2)
    ctx.fillStyle = active ? hexA('#FFD54F', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = active ? '#FFD54F' : 'rgba(255,255,255,0.18)'; ctx.lineWidth = active ? 1.3 : 0.9; ctx.stroke()
    const lab = `${a.name} ${a.P} W`
    txt(ctx, lab, bx + chipW / 2, chipY + chipH / 2 + 0.5, { color: active ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, lab, 7.6 * s, chipW - 8 * s), weight: active ? 900 : 700, align: 'center' })
  })

  /* 步① 依次高亮 */
  if (hlIdx >= 0) {
    const pulse = 0.5 + 0.5 * Math.sin((G._clock || 0) * 4.2)
    ctx.save()
    ctx.strokeStyle = hexA('#FFD54F', 0.5 + 0.45 * pulse)
    ctx.lineWidth = 1.9
    ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 11
    for (const sh of hlShapes(HM, hlIdx)) {
      if (sh.rect) { rr(ctx, sh.rect[0], sh.rect[1], sh.rect[2], sh.rect[3], 10); ctx.stroke() }
      else { ctx.beginPath(); ctx.arc(sh.circ[0], sh.circ[1], sh.circ[2], 0, Math.PI * 2); ctx.stroke() }
    }
    ctx.restore()
  }
}

/* ==================== 舞台 ②：电能表读数（示数器滚动 + 读数差） ==================== */
function drawMeterReadingStage(ctx, G, t, ui, discAng) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const hM = 122, hR = 38, hF = 46, hC = 52, hBan = 28, gap = 6
  const total = hM + hR + hF + hC + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const cx = x0 + W / 2
  const aOn = t >= TL1.A, bOn = t >= TL1.B, wOn = t >= TL1.W, jOn = t >= TL1.J, feeOn = t >= TL1.FEE, conOn = t >= TL1.CONC
  const rolling = ui.rolling
  const gold = '#FFD54F', blue = '#64B5F6', green = '#81C784'

  /* ── 大电能表 ── */
  rr(ctx, x0, y, W, hM, 12)
  const g = ctx.createLinearGradient(0, y, 0, y + hM)
  g.addColorStop(0, 'rgba(22,36,62,0.95)'); g.addColorStop(1, 'rgba(12,22,42,0.95)')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = rolling ? hexA(gold, 0.75) : 'rgba(120,170,230,0.28)'; ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, '单相电能表', x0 + 14, y + 15, { color: '#90A4AE', fs: 8.8, weight: 900 })
  txt(ctx, 'kW·h', x0 + W - 14, y + 15, { color: '#90A4AE', fs: 8.4, weight: 900, align: 'right' })

  /* 6 位示数窗（5 位整数 + 1 位小数红框）+ 右侧铝盘 */
  const ds = meterDigits(ui.wShow)
  const cw = Math.min(38, (W - 150) / 6.4), cgap = 5, dh = 46
  const dTotal = 6 * cw + 5 * cgap
  const dR = Math.min(24, (W - dTotal - 36) / 2)
  const groupW = dTotal + 14 + dR * 2
  const dx0 = x0 + Math.max(10, (W - groupW) / 2)
  for (let i = 0; i < 6; i++) {
    const bx = dx0 + i * (cw + cgap)
    rr(ctx, bx, y + 26, cw, dh, 5)
    ctx.fillStyle = i === 5 ? '#3A1418' : '#0A1120'; ctx.fill()
    ctx.strokeStyle = i === 5 ? '#EF5350' : 'rgba(144,164,174,0.5)'; ctx.lineWidth = i === 5 ? 1.6 : 1.0; ctx.stroke()
    txt(ctx, ds[i], bx + cw / 2, y + 26 + dh / 2 + 0.5, { color: i === 5 ? '#FF8A80' : '#F3F7FB', fs: 28, weight: 900, align: 'center', font: MONO })
  }
  const dcx = dx0 + dTotal + 14 + dR, dcy = y + 50
  ctx.save()
  ctx.beginPath(); ctx.arc(dcx, dcy, dR, 0, Math.PI * 2)
  ctx.fillStyle = rolling ? '#123047' : '#0B1220'; ctx.fill()
  ctx.strokeStyle = rolling ? '#7DD3FC' : '#607D8B'; ctx.lineWidth = 1.8; ctx.stroke()
  ctx.translate(dcx, dcy); ctx.rotate(discAng)
  ctx.strokeStyle = '#FF8A80'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(dR * 0.7, 0); ctx.stroke()
  ctx.restore()
  txt(ctx, '铝盘', dcx, dcy + dR + 13, { color: '#90A4AE', fs: 8.0, weight: 800, align: 'center' })

  const np = `${U} V　${RATED_I}(${MAX_I}) A　50 Hz　${N_KWH} r/(kW·h)`
  txt(ctx, np, dx0 + dTotal / 2, y + 88, { color: '#90A4AE', fs: fitFs(ctx, np, 8.2, dTotal + 8, FONT, 800), weight: 800, align: 'center' })
  const cap = '最后一位（红框）是小数位 0.1 kW·h'
  txt(ctx, cap, dx0 + dTotal / 2, y + 106, { color: gold, fs: 8.6, weight: 900, align: 'center' })
  y += hM + gap

  /* ── 上月 / 本月 示数 ── */
  const bw = (W - 8) / 2
  const box = (bx, label, val, on, col) => {
    rr(ctx, bx, y, bw, hR, 10)
    ctx.fillStyle = on ? hexA(col, 0.10) : 'rgba(255,255,255,0.03)'; ctx.fill()
    ctx.strokeStyle = on ? hexA(col, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, label, bx + 11, y + 11, { color: '#90A4AE', fs: 7.8, weight: 800 })
    txt(ctx, on ? val : '—', bx + bw - 11, y + 25, { color: on ? col : '#607D8B', fs: 12.2, weight: 900, align: 'right', font: MONO })
  }
  box(x0, '上月示数 W₁', `${f1(W_LAST)} kW·h`, aOn, gold)
  box(x0 + bw + 8, '本月示数 W₂', `${f1(W_THIS)} kW·h`, bOn, blue)
  y += hR + gap

  /* ── 读数差公式 ── */
  rr(ctx, x0, y, W, hF, 10)
  ctx.fillStyle = hexA(gold, wOn ? 0.10 : 0.03); ctx.fill()
  ctx.strokeStyle = hexA(gold, wOn ? 0.55 : 0.12); ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = `W = W₂ − W₁ = ${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h`
    txt(ctx, l1, cx, y + hF / 2 + 1, { color: gold, fs: fitFs(ctx, l1, 15.5, W - 24, MONO, 900), weight: 900, align: 'center', font: MONO })
  } else {
    const l1 = `观察：示数从 ${f1(W_LAST)} 滚到 ${f1(W_THIS)}，这段时间用了多少电？`
    txt(ctx, l1, cx, y + hF / 2 + 1, { color: '#607D8B', fs: fitFs(ctx, l1, 9.0, W - 24), weight: 700, align: 'center' })
  }
  y += hF + gap

  /* ── 换算 + 电费 ── */
  rr(ctx, x0, y, W, hC, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.22)'; ctx.lineWidth = 1; ctx.stroke()
  const l1 = jOn ? `${f1(W_DIFF)} kW·h = ${f1(W_DIFF)} × 3.6×10⁶ J = ${sciStr(W_DIFF_J)} J` : '换算成焦耳：1 kW·h = 3.6×10⁶ J'
  txt(ctx, l1, x0 + 14, y + 17, { color: jOn ? '#7DD3FC' : '#607D8B', fs: fitFs(ctx, l1, 10.2, W - 28, FONT, 900), weight: 900 })
  const l2 = feeOn ? `电费 = ${f1(W_DIFF)} kW·h × ${f2(PRICE)} 元/(kW·h) = ${f2(FEE_MONTH)} 元` : `电费 = 用电度数 × 电价（${f2(PRICE)} 元/(kW·h)）`
  txt(ctx, l2, x0 + 14, y + 37, { color: feeOn ? green : '#607D8B', fs: fitFs(ctx, l2, 10.2, W - 28, FONT, 900), weight: 900 })
  y += hC + gap

  /* ── 横幅 ── */
  const ban = '电能表的读数差 W₂ − W₁ = 这段时间消耗的电能（电功）'
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, cx, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.4, W - 16), weight: 900, align: 'center' })
}

/* ==================== 舞台 ④：电功 W = UIt ==================== */
function drawWuitStage(ctx, G, t) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const hA = 78, hB = 84, hC = 56, hWarn = 46, hBan = 28, gap = 7
  const total = hA + hB + hC + hWarn + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const cx = x0 + W / 2
  const aOn = t >= TL3.A, bOn = t >= TL3.B, cOn = t >= TL3.C, wOn = t >= TL3.WARN, conOn = t >= TL3.CONC
  const green = '#81C784', blue = '#64B5F6', gold = '#FFD54F', red = '#FF8A80'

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

  /* A：电功公式 */
  block(hA, aOn, green, '电功公式')
  if (aOn) {
    const l0 = '电流做了多少功，就消耗多少电能'
    txt(ctx, l0, x0 + 74, y + 16, { color: '#ECEFF1', fs: 9.2, weight: 900 })
    const l1 = 'W = UIt　（U 电压 V　×　I 电流 A　×　t 时间 s　→　W 焦耳 J）'
    txt(ctx, l1, x0 + 14, y + 40, { color: gold, fs: fitFs(ctx, l1, 10.4, W - 28), weight: 900 })
    const l2 = 'P = UI → W = Pt（P 不变）；纯电阻用电器：W = I²Rt = U²t/R'
    txt(ctx, l2, x0 + 14, y + 62, { color: '#B0BEC5', fs: fitFs(ctx, l2, 8.6, W - 28), weight: 700 })
  } else {
    txt(ctx, '电流做功的多少跟什么有关？电压、电流、通电时间……', x0 + 74, y + 34, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hA + gap

  /* B：代入电热水壶 */
  block(hB, bOn, blue, '代入数')
  if (bOn) {
    const l1 = `U = ${U} V，P = ${APPS[APP_DEFAULT].P} W → I = P/U = ${APPS[APP_DEFAULT].P}/${U} ≈ ${f2(APPS[APP_DEFAULT].P / U)} A`
    txt(ctx, l1, x0 + 74, y + 16, { color: '#ECEFF1', fs: fitFs(ctx, l1, 8.8, W - 84), weight: 800 })
    const l2 = `t = 20 min = ${T_RUN} s`
    txt(ctx, l2, x0 + 14, y + 36, { color: '#B0BEC5', fs: 8.8, weight: 800 })
    const l3 = `W = UIt = ${U} V × ${f2(APPS[APP_DEFAULT].P / U)} A × ${T_RUN} s ≈ 1.80×10⁶ J`
    txt(ctx, l3, x0 + 14, y + 56, { color: gold, fs: fitFs(ctx, l3, 11.6, W - 28, FONT, 900), weight: 900 })
    const l4 = `= 1.80×10⁶ J = ${fk(APPS[APP_DEFAULT].P / 1000 * T_RUN / 3600)} kW·h　（用 I = ${APPS[APP_DEFAULT].P}/${U} A 精确值得 1.8×10⁶ J）`
    txt(ctx, l4, x0 + 14, y + 73, { color: '#A5D6A7', fs: fitFs(ctx, l4, 7.8, W - 28), weight: 800 })
  } else {
    txt(ctx, `把电热水壶的 U、I、t 代入 W = UIt`, x0 + 74, y + 34, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hB + gap

  /* C：两种算法互验 */
  block(hC, cOn, '#BA68C8', '互验')
  if (cOn) {
    const l1 = `W = Pt = ${APPS[APP_DEFAULT].P} W × ${T_RUN} s = 1.8×10⁶ J = ${fk(APPS[APP_DEFAULT].P / 1000 * T_RUN / 3600)} kW·h`
    txt(ctx, l1, x0 + 74, y + 17, { color: '#E1BEE7', fs: fitFs(ctx, l1, 9.0, W - 84), weight: 900 })
    const l2 = `转数法：W = n/N = ${revTargetOf(APPS[APP_DEFAULT].P)}/${N_KWH} = ${fk(revTargetOf(APPS[APP_DEFAULT].P) / N_KWH)} kW·h → 三种算法一致 ✓`
    txt(ctx, l2, x0 + 14, y + 39, { color: '#CFD8DC', fs: fitFs(ctx, l2, 8.6, W - 28), weight: 800 })
  } else {
    txt(ctx, '用 W = Pt 再算一遍，与 W = UIt、转数法比一比', x0 + 74, y + 26, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hC + gap

  /* 易错 */
  rr(ctx, x0, y, W, hWarn, 10)
  ctx.fillStyle = wOn ? hexA(red, 0.12) : 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = wOn ? hexA(red, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = '易错 1：示数末位是小数位（4374.4 不是 43744）；电能表测的是电功，不是功率'
    const l2 = '易错 2：1 kW·h = 3.6×10⁶ J（不是 3.6×10³ J）；W = UIt 中 t 必须用秒'
    txt(ctx, l1, x0 + 12, y + 16, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.6, W - 24), weight: 900 })
    txt(ctx, l2, x0 + 12, y + 32, { color: red, fs: fitFs(ctx, l2, 8.4, W - 24), weight: 800 })
  } else {
    txt(ctx, '易错辨析：示数怎么读？电能表测的是什么？t 用什么单位？……', x0 + 12, y + 24, { color: '#607D8B', fs: 8.4, weight: 700 })
  }
  y += hWarn + gap

  /* 横幅 */
  const ban = '电能表：读数差 ΔW ｜ 转数法 W = n/N ｜ 电功 W = UIt = Pt ｜ 1 kW·h = 3.6×10⁶ J'
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, cx, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.0, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [
        ['电能表示数', `${f1(ui.wShow)} kW·h`, gold],
        ['1 kW·h 等于', '3.6×10⁶ J', blue],
        ['转数常数 N', `${N_KWH} r/(kW·h)`, green],
      ],
      status: k >= 5 ? '✓ 5 件器材认全：电能表串联在干路' : `○ 认识器材与接法（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    return {
      tiles: [
        ['上月示数 W₁', t >= TL1.A ? `${f1(W_LAST)} kW·h` : '—', t >= TL1.A ? gold : grey],
        ['本月示数 W₂', t >= TL1.B ? `${f1(W_THIS)} kW·h` : '—', t >= TL1.B ? blue : grey],
        ['本月用电 W', t >= TL1.W ? `${f1(W_DIFF)} kW·h` : '—', t >= TL1.W ? green : grey],
      ],
      status: t >= TL1.CONC
        ? `✓ 本月用电 ${f1(W_DIFF)} kW·h，电费 ${f2(FEE_MONTH)} 元`
        : (t >= TL1.W ? '● W = W₂ − W₁，再换算成焦耳、算电费' : '● 读数：红框最后一位是小数位（0.1 kW·h）'),
      col: t >= TL1.CONC ? '#66BB6A' : (t >= TL1.W ? '#FFB74D' : '#90A4AE'),
    }
  }
  if (step === 2) {
    const n = Math.floor(ui.revs + 1e-6)
    const w = ui.revs / N_KWH
    const tmin = ui.tSim / 60
    const doneN = ui.revs >= revTargetOf(ui.app.P) - 1e-6
    let status
    if (!ui.on) status = `○ 开关断开 · 闭合 S₂，只让${ui.app.name}单独工作`
    else if (ui.manual) status = `● 通路 · 手动：n = ${n} 转 → W = n/N = ${fk(w)} kW·h`
    else status = doneN ? `● 20 min：n = ${Math.round(ui.revs)} 转 → W = n/N = ${fk(w)} kW·h` : `● 通路：铝盘转动，已转 ${n} 转（${f1(tmin)} min）`
    return {
      tiles: [
        ['铝盘转数 n', ui.on ? `${n} 转` : '—', ui.on ? gold : grey],
        ['电能 W = n/N', ui.on ? `${fk(w)} kW·h` : '—', ui.on ? green : grey],
        ['通电时间 t', ui.on ? `${f1(tmin)} min` : '—', ui.on ? blue : grey],
      ],
      status,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [
      ['电功 W = UIt', t >= TL3.B ? '1.8×10⁶ J' : '—', t >= TL3.B ? gold : grey],
      ['合多少度', t >= TL3.C ? '0.5 kW·h' : '—', t >= TL3.C ? green : grey],
      ['电费', t >= TL3.C ? '0.28 元' : '—', t >= TL3.C ? blue : grey],
    ],
    status: t >= TL3.CONC ? '三种算法一致：读数差 · 转数法 · W = UIt' : '正在代入 W = UIt 计算……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电功与电能表', x + 12, y + 15, { color: '#ECEFF1', fs: 11.2, weight: 900 })
  const sub = [
    `认识电能表：示数、铭牌 ${U} V ${RATED_I}(${MAX_I}) A ${N_KWH} r/(kW·h)`,
    '读数差：本月示数 − 上月示数 = 消耗的电能',
    '转数法测电功：只让一个用电器单独工作，W = n/N',
    '电功 W = UIt = Pt：电流做了多少功，消耗多少电能',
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
    const l3 = ui.on
      ? `干路 I = I₁ + I₂ = ${f2(ui.I1)} + ${f2(ui.I2)} = ${f2(ui.I)} A`
      : '干路 I = 0（两支路开关都断开）'
    return [
      { t: '家庭电路：火线 L → 电能表 → 用电器 → 零线 N', col: '#CFD8DC' },
      { t: '电能表串联在干路：1、2 进线，3、4 出线', col: '#7DD3FC' },
      { t: l3, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 1) {
    if (t < TL1.W) {
      return [
        { t: 'W₁（上月示数） → W₂（本月示数）', col: '#CFD8DC' },
        { t: '电能表测消耗的电能：W = W₂ − W₁', col: '#7DD3FC' },
        { t: '示数末位（红框）是小数位，单位 kW·h', col: '#FFD54F' },
      ]
    }
    return [
      { t: `W = W₂ − W₁ = ${f1(W_THIS)} − ${f1(W_LAST)} = ${f1(W_DIFF)} kW·h`, col: '#A5D6A7', big: true },
      { t: t >= TL1.J ? `= ${f1(W_DIFF)} × 3.6×10⁶ J = ${sciStr(W_DIFF_J)} J` : '= ？ × 3.6×10⁶ J（把度换算成焦耳）', col: t >= TL1.J ? '#7DD3FC' : '#607D8B', mono: true },
      { t: t >= TL1.FEE ? `电费 = ${f1(W_DIFF)} × ${f2(PRICE)} = ${f2(FEE_MONTH)} 元` : `电费 = ？ × 电价（${f2(PRICE)} 元/(kW·h)）`, col: t >= TL1.FEE ? '#FFD54F' : '#607D8B', mono: true },
    ]
  }
  if (step === 2) {
    const n = Math.floor(ui.revs + 1e-6)
    const w = ui.revs / N_KWH
    const tmin = ui.tSim / 60
    if (!ui.on) {
      return [
        { t: `只让一个用电器单独工作：${ui.app.name} ${ui.app.P} W`, col: '#CFD8DC' },
        { t: '数出铝盘转过的圈数 n → W = n / N', col: '#7DD3FC' },
        { t: `N = ${N_KWH} r/(kW·h)：每消耗 1 kW·h 转 ${N_KWH} 转`, col: '#FFD54F' },
      ]
    }
    return [
      { t: `W = n / N = ${n} / ${N_KWH} = ${fk(w)} kW·h`, col: '#A5D6A7', big: true },
      { t: `W = P·t = ${f2(ui.app.P / 1000)} kW × (${f1(tmin)}/60) h = ${fk(ui.app.P / 1000 * tmin / 60)} kW·h`, col: '#7DD3FC', mono: true },
      { t: `t = ${f1(tmin)} min　n = N·W = ${N_KWH} × ${fk(w)} = ${n} 转`, col: '#FFD54F', mono: true },
    ]
  }
  return [
    { t: 'W = UIt：U 电压（V）× I 电流（A）× t 时间（s）', col: '#CFD8DC' },
    { t: `W = UIt = ${U} V × (${APPS[APP_DEFAULT].P}/${U}) A × ${T_RUN} s = 1.8×10⁶ J`, col: '#7DD3FC', mono: true },
    { t: `W = Pt = ${APPS[APP_DEFAULT].P} W × ${T_RUN} s = 1.8×10⁶ J = 0.5 kW·h`, col: '#FFD54F', mono: true },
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
  txt(ctx, '电能表与电功的四个要点', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['读数差 ΔW', '本月示数 − 上月示数', '#FFD54F', step === 0 || step === 1],
    ['转数法', 'W = n / N（kW·h）', '#81C784', step === 1 || step === 2],
    ['电功', 'W = UIt = Pt', '#64B5F6', step === 2 || step === 3],
    ['单位换算', '1 kW·h = 3.6×10⁶ J', '#FF8A80', step === 3 || step === 0],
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

/* 步② 的「读数差」计算卡（104 px，与其它步的卡片槽同高） */
function diffCard(ctx, G, t, y) {
  const x = G.panelX, w = G.PW, h = 104
  darkPanel(ctx, x, y, w, h)
  const aOn = t >= TL1.A, bOn = t >= TL1.B, wOn = t >= TL1.W, jOn = t >= TL1.J, feeOn = t >= TL1.FEE
  const title = wOn ? '读数差计算：本月用电' : '抄表：上月示数 → 本月示数'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: 9.4, weight: 900 })
  const row = (yy, lab, val, on, col) => {
    txt(ctx, lab, x + 16, yy, { color: '#90A4AE', fs: 8.2, weight: 800 })
    txt(ctx, on ? val : '—', x + w - 16, yy, { color: on ? col : '#546E7A', fs: 9.8, weight: 900, align: 'right', font: MONO })
  }
  row(y + 36, '上月示数 W₁', `${f1(W_LAST)} kW·h`, aOn, '#FFD54F')
  row(y + 53, '本月示数 W₂', `${f1(W_THIS)} kW·h`, bOn, '#64B5F6')
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 63); ctx.lineTo(x + w - 11, y + 63); ctx.stroke(); ctx.restore()
  const f1s = wOn ? `W = W₂ − W₁ = ${f1(W_DIFF)} kW·h` : 'W = W₂ − W₁ = ？（示数抄全后相减）'
  txt(ctx, f1s, x + w / 2, y + 76, { color: wOn ? '#A5D6A7' : '#607D8B', fs: fitFs(ctx, f1s, 9.6, w - 22), weight: 900, align: 'center' })
  const f2s = jOn ? `= ${sciStr(W_DIFF_J)} J　电费 ${feeOn ? f2(FEE_MONTH) + ' 元' : '…'}` : '换算成焦耳、按电价算电费…'
  txt(ctx, f2s, x + w / 2, y + 94, { color: jOn ? '#FFD54F' : '#607D8B', fs: fitFs(ctx, f2s, 8.4, w - 22), weight: 900, align: 'center' })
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
  if (step === 1) {
    y = diffCard(ctx, G, t, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '关键接法', [
      { t: '电能表串联在干路：1、2 进线，3、4 出线', col: '#7DD3FC' },
      { t: `两支路并联：白炽灯 ${LAMP.P} W ｜ ${ui.app.name} ${ui.app.P} W`, col: '#FFD54F' },
    ])
  } else if (step === 2) {
    y = linesCard(ctx, G.panelX, y, G.PW, '转数法的三个要点', [
      { t: '① 只让一个用电器单独工作（其他用电器断开）', col: '#CFD8DC' },
      { t: `② 数铝盘转数 n；N = ${N_KWH} r/(kW·h) 是铭牌常数`, col: '#7DD3FC' },
      { t: '③ W = n/N（kW·h）；再乘 3.6×10⁶ 换算成 J', col: '#FFD54F' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '三种算法，一个结果', [
      { t: `读数差：W = ${f1(W_DIFF)} kW·h（本月，约 ${sciStr(W_DIFF_J)} J）`, col: '#CFD8DC' },
      { t: '转数法 W = n/N = 0.5 kW·h；W = UIt = 1.8×10⁶ J', col: '#FFD54F' },
    ])
  }
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM
      ? ['电能表：串联在干路，测消耗的电能 ｜ 1 kW·h = 3.6×10⁶ J', '#66BB6A', true]
      : ['观察：电能表接在哪里？铭牌上的数字各表示什么？', '#FFD54F', false]
  } else if (step === 1) {
    if (t >= TL1.CONC) rt = [`本月用电 = ${f1(W_DIFF)} kW·h ｜ 电费 ${f2(FEE_MONTH)} 元`, '#66BB6A', true]
    else if (t >= TL1.W) rt = ['W = W₂ − W₁ = 106.6 kW·h → 换算成焦耳、算电费', '#FFD54F', false]
    else rt = ['观察：示数器最后一位为什么用红框？', '#FFD54F', false]
  } else if (step === 2) {
    const n = Math.floor(ui.revs + 1e-6)
    const w = ui.revs / N_KWH
    if (!ui.on) rt = ['开关断开：铝盘不转、示数不走', '#90A4AE', true]
    else if (ui.manual) rt = [`手动：n = ${n} 转 → W = n/N = ${fk(w)} kW·h`, '#66BB6A', true]
    else if (t >= TL2.CONC) rt = ['W = n/N = 300/600 = 0.5 kW·h = 1.8×10⁶ J（与 W = Pt 一致）', '#66BB6A', true]
    else rt = [`观察：铝盘每转 1 转，消耗电能 1/${N_KWH} kW·h`, '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC
      ? ['电功 W = UIt = Pt = 1.8×10⁶ J = 0.5 kW·h', '#66BB6A', true]
      : ['代入 W = UIt：U、I、t 三个量要对应用电器与时间', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0].replace('106.6', f1(W_DIFF)), rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    const nm = k > 0 ? elName(k - 1, ui.app) : ''
    return [
      [`认识器材：${k} / 5${k ? ' · ' + nm : ''}`, '#FFD54F'],
      [k >= 5 ? '电能表串联在干路 · 1、2 进线 3、4 出线' : '按顺序认识 5 件器材', '#90A4AE'],
    ]
  }
  if (step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`${ui.app.name} ${ui.app.P} W`, '#FFD54F'])
    if (ui.on) {
      out.push([`n = ${Math.floor(ui.revs + 1e-6)} 转`, '#FFD54F'])
      out.push([`W = ${fk(ui.revs / N_KWH)} kW·h`, '#81C784'])
    } else {
      out.push([`示数 ${f1(ui.wShow)} kW·h`, '#FFD54F'])
    }
    return out
  }
  return []
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow, disc) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], CHIPS[step])

  /* 底部旁白字幕 */
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci]}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, capMaxW), weight: 700 })

  if (step === 1) {
    drawMeterReadingStage(ctx, G, t, ui, disc)
  } else if (step === 3) {
    drawWuitStage(ctx, G, t)
  } else {
    const HM = hmGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
    G._clock = clock
    G._flow = flow
    G._disc = disc
    drawHomeStage(ctx, G, HM, step, t, ui, hlIdx)
    drawLegendAC(ctx, G, G.stageBot - 24, ui.on)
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
    { bright: 0.55, frac: 0.35, I: 0, kwh: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function ElectricEnergyScene() {
  const { compact, portrait } = useStageLayout()
  /* 手机横屏藏掉全局「⤢ 全览」浮钮与双指提示（否则压住侧栏脚注 / Tab2 器材栏下端）；桌面不动 */
  useHideMobileFit(compact)
  const sideScrollRef = useRef(null)
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, disc: 0, sw1: null, sw2: null, load: null, mRevs: 0, wireColor: '#F44336' })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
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
      const uiPre = stateOf(s.step, s.t, s)
      if (s.run && !uiPre.manual && !s.paused) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const ui = stateOf(s.step, s.t, s)
      /* 手动：有电流时按 ×120 倍速累积铝盘转数（步 ①② 同一套） */
      if (ui.manual && ui.on && (s.step === 0 || s.step === 2)) s.mRevs += (ui.P / 50) * dt
      if (ui.on) {
        s.flow += dt * (18 + 30 * (ui.I / I_MAX))
        s.disc += dt * 2 * Math.PI * (0.5 + 1.5 * (ui.P / P_MAX))
      } else if (ui.rolling) {
        s.disc += dt * 2 * Math.PI * 2.2
      }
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
          drawScene(ctx, L, s.step, s.t, ui, s.clock, s.flow, s.disc)
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      const done = s.run && s.t >= DUR[s.step]
      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding('ok')
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw1 === null ? 'a' : s.sw1 ? 'c' : 'o'}|${s.sw2 === null ? 'a' : s.sw2 ? 'c' : 'o'}|${s.load === null ? 'a' : s.load}|${Math.floor(ui.revs + 1e-6)}|${Math.floor(s.t * 10)}`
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
    s.sw1 = null
    s.sw2 = null
    s.load = null
    s.mRevs = 0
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
      cur.sw1 = null
      cur.sw2 = null
      cur.load = null
      cur.mRevs = 0
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：开关 S₁ / S₂ → 手动通断；用电器按钮 → 手动切换（▶ 演示 / 切步 恢复自动） */
  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 0 && cur.step !== 2) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const HM = hmGeom(G)
    const sc = HM.s
    const st = stateOf(cur.step, cur.t, cur)
    const beginManual = () => {
      if (cur.sw1 === null && cur.sw2 === null && cur.load === null) {
        cur.sw1 = st.on1
        cur.sw2 = st.on2
        cur.load = st.load
        cur.mRevs = st.revs
      }
    }
    const nearSw = Math.abs(dx - HM.swX) <= HM.hSw + 14 * sc
    if (nearSw && Math.abs(dy - HM.yA) <= 26 * sc) {
      beginManual()
      cur.sw1 = !cur.sw1
      lastKey.current = ''
      bump()
      return
    }
    if (nearSw && Math.abs(dy - HM.yB) <= 26 * sc) {
      beginManual()
      cur.sw2 = !cur.sw2
      lastKey.current = ''
      bump()
      return
    }
    if (dy >= HM.chipY - 4 * sc && dy <= HM.chipY + HM.chipH + 4 * sc) {
      for (let i = 0; i < APPS.length; i++) {
        const bx = HM.chipsX0 + i * (HM.chipW + HM.chipGap)
        if (dx >= bx - 2 * sc && dx <= bx + HM.chipW + 2 * sc) {
          beginManual()
          if (cur.load !== i) { cur.load = i }
          lastKey.current = ''
          bump()
          return
        }
      }
    }
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  /* 侧栏 live 卡（3 项，与画布读数同源；手机横屏用短标签） */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['电能表示数', `${f1(ui.wShow)} kW·h`, GOLD_D, '示数'],
      ['1 kW·h 等于', '3.6×10⁶ J', '#1565C0', '1 kW·h'],
      ['转数常数 N', `${N_KWH} r/(kW·h)`, '#2E7D32', 'N'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['上月示数 W₁', t >= TL1.A ? `${f1(W_LAST)} kW·h` : '—', t >= TL1.A ? GOLD_D : '#78909C', 'W₁'],
      ['本月示数 W₂', t >= TL1.B ? `${f1(W_THIS)} kW·h` : '—', t >= TL1.B ? '#1565C0' : '#78909C', 'W₂'],
      ['本月用电 W', t >= TL1.W ? `${f1(W_DIFF)} kW·h` : '—', t >= TL1.W ? '#2E7D32' : '#78909C', 'W'],
    ]
  } else if (step === 2) {
    const n = Math.floor(ui.revs + 1e-6)
    const w = ui.revs / N_KWH
    liveItems = [
      ['铝盘转数 n', ui.on ? `${n} 转` : '—', ui.on ? GOLD_D : '#78909C', 'n'],
      ['电能 W = n/N', ui.on ? `${fk(w)} kW·h` : '—', ui.on ? '#2E7D32' : '#78909C', 'W'],
      ['通电时间 t', ui.on ? `${f1(ui.tSim / 60)} min` : '—', ui.on ? '#1565C0' : '#78909C', 't'],
    ]
  } else {
    liveItems = [
      ['电功 W = UIt', t >= TL3.B ? '1.8×10⁶ J' : '—', t >= TL3.B ? GOLD_D : '#78909C', 'W'],
      ['合多少度', t >= TL3.C ? '0.5 kW·h' : '—', t >= TL3.C ? '#2E7D32' : '#78909C', '度'],
      ['电费', t >= TL3.C ? '0.28 元' : '—', t >= TL3.C ? '#1565C0' : '#78909C', '电费'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电功与电能表'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物器材）。按「Tab2 开工体检」诊断修复：器材栏正名（灵敏电流计 / 电流表 / 电阻 5Ω）+ hint 落到本课操作 */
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
            hint="接法：交流电源（L 红 / N 蓝 / E 黑）→ 电能表 1、2 进线（L 进 1、N 进 2），表 3（L 出）、4（N 出）→ 空气开关 L 进 / N 进，空开 L 出 / N 出 → 三孔插座 L / E / N。电能表串联在干路，测消耗的电能；洗衣机 / 电饭煲 / 电热水壶 / 电暖器没有接线柱，直接拖到三孔插座孔上就自动并联（干路 I = 各支路之和）。轻点面板开关 / 空开 / 插座看通断，双击电能表看读数（W = … kW·h · I = … A）；右上「走字倍速」加快计数器跳字。用示数差 W₂ − W₁ 或转数法 W = n/N（600 r/kW·h）算电功，再乘 3.6×10⁶ 换算成 J。"
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              /* 两组分开排（S1-R⑫）：家庭电路（220 V）在上、电池组电路（低压直流）在下，省得 24 格滑半天找不到器材 */
              { group: '家庭电路 220 V' },
              { type: 'acSource', name: '交流电源', icon: thumb('acSource') },
              { type: 'energyMeter', name: '电能表', icon: thumb('energyMeter') },
              { type: 'breaker', name: '空气开关', icon: thumb('breaker') },
              { type: 'wallSwitch', name: '面板开关', icon: thumb('wallSwitch') },
              { type: 'socket3', name: '三孔插座', icon: thumb('socket3') },
              { type: 'washer', name: '洗衣机', icon: thumb('washer') },
              { type: 'kettle', name: '电热水壶', icon: thumb('kettle') },
              { type: 'riceCooker', name: '电饭煲', icon: thumb('riceCooker') },
              { type: 'heater', name: '电暖器', icon: thumb('heater') },
              { group: '电池组电路' },
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'accumulator', name: '蓄电池', icon: thumb('accumulator') },
              { type: 'bulb', name: '灯泡', icon: thumb('bulb') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'resistor5', name: '电阻 5Ω', icon: thumb('resistor5') },
              { type: 'rheostat', name: '滑变', icon: thumb('rheostat') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
              { type: 'ammeter', name: '灵敏电流计', icon: thumb('ammeter') },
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '电功与电能表' : '⚡ 电功与电能表 · 读数 · 转数法'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'W = UIt · W = n/N · 1 kW·h = 3.6×10⁶ J' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 电功与电能</span>}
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
              <div style={styles.manualHint}>手动模式：已点击开关 / 切换用电器（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 VoltAmpereResistorScene 同一套）          */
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