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
import { symBattery, symResistor, symMeter, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'

/**
 * SeriesParallelScene — 串并联电路规律（电学第 2 项，沿用「简单电路」模板）
 * Tab1 📊 实验演示：暗场四步 —— ① 认识串联 → ② 串联规律 → ③ 并联规律 → ④ 对比与易错
 *                  画布点击开关可手动通断（「▶ 演示」或切步恢复自动）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物器材），保持原样冻结
 */

/* ==================== 口径：全部由 CFG 派生 ==================== */
const E = CFG.VS.V          // 3.0 V
const rIn = CFG.VS.r        // 0.1 Ω
const R1 = 10               // resistor10
const R2 = 15               // resistor15
const Rs = R1 + R2          // 25 Ω
const Rp = (R1 * R2) / (R1 + R2) // 6 Ω
const I_S = E / (Rs + rIn)            // 0.119522 A
const U1_S = I_S * R1                 // 1.19522 V
const U2_S = I_S * R2                 // 1.79283 V
const U_S = I_S * Rs                  // 2.98805 V
const I_P = E / (Rp + rIn)            // 0.491803 A
const U_P = I_P * Rp                  // 2.95082 V
const I1_P = U_P / R1                 // 0.295082 A
const I2_P = U_P / R2                 // 0.196721 A

const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.8, 8.8, 9.4]
const TL0 = { P: [0.5, 1.6, 2.7, 3.8, 4.9, 6.0], SUM: 6.6, CONC: 7.4 }
const TL1 = { CLOSE: 0.9, CLOSE1: 1.08, LIT0: 1.1, LIT1: 1.6, I1: 1.8, I2: 2.6, I3: 3.4, SUMI: 4.0, V1: 4.6, V2: 5.2, VT: 5.8, SUMU: 6.4, CONC: 8.4 }
const TL2 = { CLOSE: 0.7, CLOSE1: 0.88, LIT0: 0.9, LIT1: 1.4, V: 1.8, A1: 2.6, A2: 3.2, ATOT: 4.0, SUM: 4.6, CONC: 7.2 }
const TL3 = { R: [1.0, 2.4, 3.8, 5.0], CONC: 6.6, WARN: 7.6 }

const TOP_TITLE = [
  '① 认识串联电路：R₁、R₂ 首尾相接，只有一条电流路径',
  '② 串联规律：电流处处相等，总电压等于各部分电压之和',
  '③ 并联规律：各支路电压相等，干路电流等于各支路电流之和',
  '④ 对比与易错：串联「I 等 U 和」· 并联「U 等 I 和」',
]
const STEPS = [
  { short: '① 认识串联' },
  { short: '② 串联规律' },
  { short: '③ 并联规律' },
  { short: '④ 对比易错' },
]
const CHIPS = [
  [`电池组 E = ${f2(E)} V`, `r = ${rIn} Ω`, `R₁ = ${R1} Ω · R₂ = ${R2} Ω`, '开关断开'],
  [`I = E/(R₁+R₂+r) ≈ ${f2(I_S)} A`, `U₁ = ${f2(U1_S)} V`, `U₂ = ${f2(U2_S)} V`, `U = ${f2(U_S)} V`],
  [`R并 = ${Rp} Ω`, `U = ${f2(U_P)} V`, `I₁ = ${f3(I1_P)} A`, `I = ${f3(I_P)} A`],
  ['串联：I 等 U 和', '并联：U 等 I 和', `R串 = ${Rs} Ω`, `R并 = ${Rp} Ω`],
]

const STEP_CANVAS = [
  [
    '串联：把 R₁、R₂ 首尾相接，电流只有一条路径',
    `电池组 E = ${f2(E)} V（内阻 r = ${rIn} Ω）提供电压，开关控制通断`,
    '电流表串联接入回路测电流；电压表并联在电阻两端测电压',
    '先认识器材与接法：开关尚未闭合，暂不读数（第②③步再闭合开关观察各表）',
  ],
  [
    `闭合开关：R₁ = ${R1} Ω 与 R₂ = ${R2} Ω 串联，回路接通`,
    `把电流表依次接在三处：I₁、I₂、I₃ 读数都是 ${f2(I_S)} A —— 串联电流处处相等`,
    `V₁ 测 R₁ 两端电压：U₁ = IR₁ ≈ ${f2(U1_S)} V；V₂ 测 R₂：U₂ ≈ ${f2(U2_S)} V`,
    `总电压表 V：U = ${f2(U1_S)} + ${f2(U2_S)} = ${f2(U_S)} V —— 串联总电压等于各部分电压之和`,
  ],
  [
    '把同一对电阻改接成并联：R₁、R₂ 并排接在同一对节点上',
    `电压表 V 并在支路两端：U = ${f2(U_P)} V —— 两条支路电压相等 U₁ = U₂ = U`,
    `支路电流表：I₁ ≈ ${f3(I1_P)} A（R₁ = ${R1} Ω），I₂ ≈ ${f3(I2_P)} A（R₂ = ${R2} Ω）`,
    `干路电流表：I ≈ ${f2(I_P)} A = I₁ + I₂（${f3(I1_P)} + ${f3(I2_P)} = ${f3(I_P)} A）—— 干路电流等于各支路之和`,
  ],
  [
    '串联：一条路径 → 电流处处相等；总电压等于各部分电压之和',
    '并联：同一对节点 → 各支路电压相等；干路电流等于各支路电流之和',
    `电阻：串联 R = R₁ + R₂ = ${Rs} Ω（变大）；并联 R = ${Rp} Ω（变小）`,
    '易错：串联电压不相等（大电阻分压多）；并联电流不相等（小电阻分流多）',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: `探究串联和并联电路中电流、电压、电阻的规律：串联 I 等 U 和，并联 U 等 I 和。`,
  principle:
    `① **串联**：只有一条电流路径 → 电流处处相等 \`I = I₁ = I₂\`；总电压等于各部分电压之和 \`U = U₁ + U₂\`；总电阻 \`R = R₁ + R₂\`（比任一个都大）。\n` +
    `② **并联**：各支路两端是同一对节点 → 电压相等 \`U = U₁ = U₂\`；干路电流等于各支路电流之和 \`I = I₁ + I₂\`；总电阻 \`1/R = 1/R₁ + 1/R₂\`（比任一支路都小）。\n` +
    `③ **分配规律**：串联电压按电阻**正比**分配（大电阻分压多）；并联电流按电阻**反比**分配（小电阻分流多）。\n` +
    `④ 同一对电阻 \`R₁ = ${R1} Ω\`、\`R₂ = ${R2} Ω\`，电源 \`E = ${f2(E)} V\`（\`r = ${rIn} Ω\`），只改变接法（串联 ↔ 并联）做对比。`,
  apparatus:
    `① Tab1：电池组（E = ${f2(E)} V、r = ${rIn} Ω）、开关、定值电阻 R₁ = ${R1} Ω、R₂ = ${R2} Ω、电流表（${CFG.AMM_FS} A 量程）、电压表（${CFG.VOLT_FS} V 量程）、导线\n` +
    `② Tab2：电池组、蓄电池、灯泡、开关、电阻（5 Ω）、滑变（0–10 Ω）、电流表、电压表，自由选取搭建\n` +
    `③ 电表规格：电流表内阻 ${CFG.AMM_R} Ω、电压表内阻 10 MΩ；Tab1 按**理想电表**处理（影响 < 0.1%）\n` +
    `④ 电阻按**标注阻值恒定**处理，不计温度影响`,
  steps: [
    [
      `看左侧：R₁ = ${R1} Ω 与 R₂ = ${R2} Ω **首尾相接**在上边，电源、开关在下面，组成只有**一条路径**的回路。`,
      '点「▶ 演示」：画面依次用虚线圈指出**电源 → 开关 → R₁ → R₂ → 电流表 → 电压表**。',
      '认清接法：**电流表串联**接在回路里（测通过它的电流）；**电压表并联**在电阻两端（V₁ 并 R₁、V₂ 并 R₂、V 并 R₁+R₂ 整段）。',
      '第①步先认识串联电路的接法、暂不读数；开关在第②③步闭合后再观察电流表、电压表的示数。',
    ],
    [
      '点「▶ 演示」或直接点画面里的开关：闸刀落下，**回路接通**（串联，只有一条路径）。',
      `看三处电流表：**I₁ = I₂ = I₃ ≈ ${f2(I_S)} A** —— 串联电路中电流**处处相等**（电流表接在哪都一样）。`,
      `看电压表：**U₁ = IR₁ ≈ ${f2(U1_S)} V**，**U₂ = IR₂ ≈ ${f2(U2_S)} V**；电阻大的 R₂ 分得的电压大。`,
      `总电压表：**U = U₁ + U₂ ≈ ${f2(U_S)} V**（= 电源电动势减内阻压降 E − Ir ≈ ${f2(E)} − ${f2(I_S * rIn)} V）。`,
    ],
    [
      '点「▶ 演示」：把同一对电阻**改接成并联** —— R₁、R₂ 并排，两端接在同一对节点上（干路在左侧）。',
      `看电压表：V 并在两条支路两端，**U = ${f2(U_P)} V** → 并联各支路**电压相等**：U₁ = U₂ = U。`,
      `看支路电流表：**I₁ ≈ ${f3(I1_P)} A**（R₁ = ${R1} Ω）、**I₂ ≈ ${f3(I2_P)} A**（R₂ = ${R2} Ω）；电阻小的 R₁ 分得电流大。`,
      `看干路电流表：**I ≈ ${f2(I_P)} A ≈ I₁ + I₂**（${f3(I1_P)} + ${f3(I2_P)} = ${f3(I_P)} A）—— 并联干路电流等于各支路电流之和。`,
    ],
    [
      `看对比表：**串联**「电流处处相等（${f2(I_S)} A）、电压相加（${f2(U1_S)} + ${f2(U2_S)} = ${f2(U_S)} V）、电阻相加（${Rs} Ω）」。`,
      `看对比表：**并联**「电压相等（${f2(U_P)} V）、电流相加（${f3(I1_P)} + ${f3(I2_P)} = ${f3(I_P)} A ≈ ${f2(I_P)} A）、电阻变小（${Rp} Ω）」。`,
      '记分配：串联**电压**跟电阻成**正比**（大电阻分压多）；并联**电流**跟电阻成**反比**（小电阻分流多）。',
      '避易错：串联电流相等但电压一般不相等；并联电压相等但电流一般不相等（只有两电阻相等时才相等）。',
    ],
  ],
  notes: [
    [
      '连接电路时开关要**断开**，检查无误后再闭合。',
      '**电流表串联**接入、**电压表并联**接入，不能让电流表直接接在电源两极。',
      '电压表、电流表都要注意量程与“+”“−”接线柱，不能接反。',
    ],
    [
      '串联**只有一条电流路径**，电流表接在何处读数都相同。',
      `电源有内阻：**U = E − Ir ≈ ${f2(U_S)} V**，略小于电动势 ${f2(E)} V。`,
      '串联总电阻 **R = R₁ + R₂**，比其中任一个电阻都大。',
    ],
    [
      '并联时各支路两端是**同一对节点**，所以各支路**电压相等**。',
      `干路电流**等于各支路电流之和**：I = I₁ + I₂ ≈ ${f2(I_P)} A。`,
      `并联总电阻**比任一支路电阻都小**（R并 = ${Rp} Ω < R₁ = ${R1} Ω）。`,
    ],
    [
      `易错：串联电压**不相等**（U₁ = ${f2(U1_S)} V ≠ U₂ = ${f2(U2_S)} V）。`,
      `易错：并联电流**不相等**（I₁ = ${f3(I1_P)} A ≠ I₂ = ${f3(I2_P)} A）。`,
      '判断串/并联：看电流**有几条路径**（一条 = 串联，多条 = 并联）。',
    ],
  ],
  conclusion: [
    `**串联**：R₁、R₂ 首尾相接，只有**一条电流路径**；电流表串联接入、电压表并联接入；闭合开关后由电表读数归纳串联规律。`,
    `**串联规律**：I₁ = I₂ = I₃ ≈ **${f2(I_S)} A**（处处相等）；U₁ ≈ ${f2(U1_S)} V、U₂ ≈ ${f2(U2_S)} V，**U = U₁ + U₂ ≈ ${f2(U_S)} V**；R = R₁ + R₂ = ${Rs} Ω。`,
    `**并联规律**：U₁ = U₂ = U ≈ **${f2(U_P)} V**（各支路相等）；I₁ ≈ ${f3(I1_P)} A、I₂ ≈ ${f3(I2_P)} A，**I = I₁ + I₂ ≈ ${f2(I_P)} A**；R并 = ${Rp} Ω。`,
    `**串联：I 等、U 和、R 和**；**并联：U 等、I 和、R 小**。串联电压按电阻正比分配，并联电流按电阻反比分配。`,
  ],
  primaryIdle: [
    '▶ 演示：依次认识串联电路里的 6 个元件',
    '▶ 演示：闭合开关，读三处电流和两段电压',
    '▶ 演示：改接并联，读电压、支路电流与干路电流',
    '▶ 演示：逐行对比串联与并联的规律',
  ],
  primaryDone: [
    '↺ 再演示一次（认识串联元件）',
    '↺ 再演示一次（串联规律）',
    '↺ 再演示一次（并联规律）',
    '↺ 再演示一次（对比与易错）',
  ],
}

const FOOT_FULL =
  `口径：电池组电动势 E = ${f2(E)} V、内阻 r = ${rIn} Ω；定值电阻 R₁ = ${R1} Ω、R₂ = ${R2} Ω（按标注阻值恒定，不计温度影响）；` +
  `电流表量程 ${CFG.AMM_FS} A、电压表量程 ${CFG.VOLT_FS} V，按**理想电表**处理（电流表内阻 ${CFG.AMM_R} Ω、电压表内阻 10 MΩ 对读数影响 < 0.1%，忽略不计）；导线电阻忽略。` +
  `串联：R = R₁ + R₂ = ${Rs} Ω，I = E/(R+r) = ${f2(E)}/${(Rs + rIn).toFixed(1)} ≈ ${f2(I_S)} A（三处相等），U₁ = IR₁ ≈ ${f2(U1_S)} V，U₂ = IR₂ ≈ ${f2(U2_S)} V，U = U₁ + U₂ ≈ ${f2(U_S)} V（= E − Ir）。` +
  `并联：R并 = R₁R₂/(R₁+R₂) = ${Rp} Ω，U = E·R并/(R并+r) = ${f2(E)}×${Rp}/${(Rp + rIn).toFixed(1)} ≈ ${f2(U_P)} V（各支路相等），I₁ = U/R₁ ≈ ${f3(I1_P)} A，I₂ = U/R₂ ≈ ${f3(I2_P)} A，I = I₁ + I₂ ≈ ${f3(I_P)} A ≈ ${f2(I_P)} A。` +
  `串联电流保留两位小数（${f2(I_S)} A）；并联支路电流保留三位小数（${f3(I1_P)} + ${f3(I2_P)} = ${f3(I_P)} A），以便核对 I = I₁ + I₂。画面点击开关可手动通断（「▶ 演示」或切换步骤恢复自动演示）。`

const FOOT_COMPACT = `口径：E=${f2(E)} V · r=${rIn} Ω · R₁=${R1} Ω · R₂=${R2} Ω`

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

function seriesGeom(G) {
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 36
  const availH = availBot - availTop
  let loopW = Math.min(G.stageW - 16, 344)
  let s = 1, loopH = 1
  for (; loopW >= 200; loopW -= 6) {
    s = Math.max(0.72, Math.min(1.08, loopW / 322))
    loopH = Math.round(loopW * 0.46)
    if (loopH + 176 * s <= availH) break
  }
  const span = loopH + 176 * s
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 110 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2, xR = G.cx + loopW / 2
  const midY = (yT + yB) / 2
  const r1x = xL + loopW * 0.28
  const r2x = xL + loopW * 0.68
  const battX = xL + loopW * 0.22
  const swX = xL + loopW * 0.75
  const hRes = symHalf('resistor', s)
  const hMet = symHalf('meter', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const vTier = yT - 42 * s
  const vTotTier = yT - 86 * s
  const tap = hRes + 12 * s
  const tapTotL = r1x - hRes - 21 * s
  const tapTotR = r2x + hRes + 21 * s
  return { loopW, loopH, s, xL, xR, yT, yB, midY, r1x, r2x, battX, swX, hRes, hMet, hBat, hSw, vTier, vTotTier, tap, tapTotL, tapTotR }
}

function parallelGeom(G) {
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 36
  const availH = availBot - availTop
  let loopW = Math.min(G.stageW - 16, 340)
  let s = 1, loopH = 1
  for (; loopW >= 200; loopW -= 6) {
    s = Math.max(0.74, Math.min(1.08, loopW / 322))
    loopH = Math.round(loopW * 0.5)
    if (loopH + 84 * s <= availH) break
  }
  const span = loopH + 84 * s
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 16 * s
  const yB = yT + loopH
  const xL = G.cx - loopW / 2, xR = G.cx + loopW / 2
  const midY = (yT + yB) / 2
  const bx1 = xL + loopW * 0.51
  const bx2 = xR
  const vx = xL + loopW * 0.40
  const battX = xL + loopW * 0.13
  const swX = xL + loopW * 0.31
  const hRes = symHalf('resistor', s)
  const hMet = symHalf('meter', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const rY = yT + loopH * 0.33
  const aY = yT + loopH * 0.74
  return { loopW, loopH, s, xL, xR, yT, yB, midY, bx1, bx2, vx, battX, swX, hRes, hMet, hBat, hSw, rY, aY }
}

/* ==================== 状态机 ==================== */
function leverAt(step, t, userSw) {
  if (userSw !== null) return userSw ? 1 : 0
  if (step === 0) return 0
  if (step === 1) return clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  if (step === 2) return clamp01((t - TL2.CLOSE) / (TL2.CLOSE1 - TL2.CLOSE))
  return 0
}
function stateOf(step, t, userSw) {
  const lever = leverAt(step, t, userSw)
  const on = lever >= 0.999
  const mode = step <= 1 ? 'series' : step === 2 ? 'parallel' : 'none'
  let ramp = 1
  if (on && userSw === null) {
    if (step === 1) ramp = clamp01((t - TL1.LIT0) / (TL1.LIT1 - TL1.LIT0))
    else if (step === 2) ramp = clamp01((t - TL2.LIT0) / (TL2.LIT1 - TL2.LIT0))
  }
  const onS = on && mode === 'series'
  const onP = on && mode === 'parallel'
  return {
    lever, on, mode, ramp,
    manual: userSw !== null,
    I: onS ? I_S * ramp : onP ? I_P * ramp : 0,
    Itot: onS ? I_S * ramp : onP ? I_P * ramp : 0,
    I1: onS ? I_S * ramp : onP ? I1_P * ramp : 0,
    I2: onS ? I_S * ramp : onP ? I2_P * ramp : 0,
    U: onS ? U_S * ramp : onP ? U_P * ramp : 0,
    U1: onS ? U1_S * ramp : onP ? U_P * ramp : 0,
    U2: onS ? U2_S * ramp : onP ? U_P * ramp : 0,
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

function dashRing(ctx, x, y, w, h, col, latest) {
  ctx.save()
  ctx.setLineDash([4, 3])
  ctx.strokeStyle = hexA(col, latest ? 1 : 0.5)
  ctx.lineWidth = latest ? 1.8 : 1.1
  if (latest) { ctx.shadowColor = hexA(col, 0.8); ctx.shadowBlur = 8 }
  rr(ctx, x, y, w, h, 8)
  ctx.stroke()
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

/* 闸刀开关（亮黄） */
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

/* ==================== 串联舞台 ==================== */
function drawSeriesStage(ctx, G, SG, step, t, ui, clock) {
  const { xL, xR, yT, yB, midY, r1x, r2x, battX, swX, s, hRes, hMet, hBat, hSw, vTier, vTotTier, tap, tapTotL, tapTotR } = SG
  const cx = G.cx
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const volR = 14 * s
  const rev = ui.manual
  const showProbes = step >= 1
  const green = on ? '#7CB342' : '#546E7A'
  const fsL = 8.2
  const pIdx = step === 0 && t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1

  /* 导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yT); ctx.lineTo(r1x - hRes, yT)
  ctx.moveTo(r1x + hRes, yT); ctx.lineTo(r2x - hRes, yT)
  ctx.moveTo(r2x + hRes, yT); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(xR, midY - hMet)
  ctx.moveTo(xR, midY + hMet); ctx.lineTo(xR, yB)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表并联引线 */
  ctx.save()
  ctx.strokeStyle = green; ctx.lineWidth = 1.5 * s + 0.4; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(r1x - tap, yT); ctx.lineTo(r1x - tap, vTier); ctx.lineTo(r1x - volR, vTier)
  ctx.moveTo(r1x + tap, yT); ctx.lineTo(r1x + tap, vTier); ctx.lineTo(r1x + volR, vTier)
  ctx.moveTo(r2x - tap, yT); ctx.lineTo(r2x - tap, vTier); ctx.lineTo(r2x - volR, vTier)
  ctx.moveTo(r2x + tap, yT); ctx.lineTo(r2x + tap, vTier); ctx.lineTo(r2x + volR, vTier)
  ctx.moveTo(tapTotL, yT); ctx.lineTo(tapTotL, vTotTier); ctx.lineTo(cx - volR, vTotTier)
  ctx.moveTo(tapTotR, yT); ctx.lineTo(tapTotR, vTotTier); ctx.lineTo(cx + volR, vTotTier)
  ctx.stroke()
  ctx.restore()

  /* 电流方向箭头 */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, xR + 9, (midY + hMet + yB) / 2, 'u', ac, sz)
    arrowHead(ctx, (xL + r1x - hRes) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, (xL + battX - hBat) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (r2x + hRes + xR) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, xL - 9, (yT + midY - hMet) / 2, 'd', ac, sz)
  }

  /* 流动点 */
  if (on) {
    const pts = [
      { x: battX + hBat, y: yB }, { x: xR, y: yB }, { x: xR, y: yT },
      { x: xL, y: yT }, { x: xL, y: yB }, { x: battX - hBat, y: yB },
    ]
    const gap = 24
    const phase = clock * 18
    dotsAlong(ctx, pts, { gap, phase, color: '#FFD54F', r: 1.7, alpha: 0.9, rev: true })
    dotsAlong(ctx, pts, { gap, phase, color: '#FF5252', r: 2.3 })
  }

  /* 元件（遮住导线和流动点） */
  symResistor(ctx, r1x, yT, { scale: s, ink, fill: '#0E1A2E' })
  symResistor(ctx, r2x, yT, { scale: s, ink, fill: '#0E1A2E' })
  symMeter(ctx, xR, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
  if (showProbes) {
    symMeter(ctx, xL, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
    symMeter(ctx, cx, yT, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
  }
  symMeter(ctx, r1x, vTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : ink, fill: '#0E1A2E' })
  symMeter(ctx, r2x, vTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : ink, fill: '#0E1A2E' })
  symMeter(ctx, cx, vTotTier, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : ink, fill: '#0E1A2E' })
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#FFE082' : ink)

  /* 标注 */
  const leverTxt = ui.lever >= 0.999 ? '闭合' : ui.lever <= 0.001 ? '断开' : '…'
  const labBat = '电源（电池组 3.0 V）'
  txt(ctx, labBat, battX, yB + 21 * s + 7, { color: pIdx === 0 ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, labBat, fsL, SG.loopW * 0.38), weight: 800, align: 'center' })
  txt(ctx, `开关（${leverTxt}）`, swX, yB + 21 * s + 7, { color: pIdx === 1 ? '#A5D6A7' : '#B0BEC5', fs: fsL, weight: 800, align: 'center' })
  txt(ctx, `R₁ = ${R1} Ω`, r1x, yT + 19 * s, { color: pIdx === 2 ? '#FFB74D' : '#B0BEC5', fs: fsL, weight: 800, align: 'center' })
  txt(ctx, `R₂ = ${R2} Ω`, r2x, yT + 19 * s, { color: pIdx === 3 ? '#FFB74D' : '#B0BEC5', fs: fsL, weight: 800, align: 'center' })

  if (step === 0) {
    txt(ctx, '电流表 A', xR - hMet - 6 * s, midY, { color: pIdx === 4 ? '#9BD8FF' : '#B0BEC5', fs: fsL, weight: 800, align: 'right' })
  } else if (rev || t >= TL1.I3) {
    txt(ctx, `I₃ = ${f2(ui.I)} A`, xR - hMet - 6 * s, midY, { color: on ? '#7DD3FC' : '#78909C', fs: fsL, weight: 800, align: 'right' })
  }
  if (showProbes) {
    if (rev || t >= TL1.I1) txt(ctx, `I₁ = ${f2(ui.I)} A`, xL + hMet + 6 * s, midY - 1, { color: on ? '#7DD3FC' : '#78909C', fs: fsL, weight: 800 })
    if (rev || t >= TL1.I2) txt(ctx, `I₂ = ${f2(ui.I)} A`, cx, yT + 19 * s, { color: on ? '#7DD3FC' : '#78909C', fs: fsL, weight: 800, align: 'center' })
  }

  /* 电压表读数 */
  const vcol = on ? '#FFD54F' : '#78909C'
  const v1txt = (step === 0 || rev || t >= TL1.V1) ? `U₁ = ${f2(ui.U1)} V` : 'U₁ = —'
  const v2txt = (step === 0 || rev || t >= TL1.V2) ? `U₂ = ${f2(ui.U2)} V` : 'U₂ = —'
  const vttxt = (step === 0 || rev || t >= TL1.VT) ? `U = ${f2(ui.U)} V` : 'U = —'
  txt(ctx, v1txt, r1x, vTier + 23 * s, { color: vcol, fs: fsL, weight: 800, align: 'center' })
  txt(ctx, v2txt, r2x, vTier + 23 * s, { color: vcol, fs: fsL, weight: 800, align: 'center' })
  txt(ctx, vttxt, cx, vTotTier + 23 * s, { color: vcol, fs: fsL, weight: 800, align: 'center' })
  if (step === 1 && on && (rev || t >= TL1.SUMU)) {
    txt(ctx, 'U₁ + U₂ = U ✓', cx, vTotTier - 15 * s - 8 * s, { color: '#81C784', fs: fsL, weight: 900, align: 'center' })
  }

  /* 高亮圈 */
  const ringMet = (mx, my, col, latest) => dashRing(ctx, mx - hMet - 7 * s, my - hMet - 7 * s, 2 * hMet + 14 * s, 2 * hMet + 14 * s, col, latest)
  if (pIdx >= 0) {
    if (pIdx >= 0) dashRing(ctx, battX - hBat - 8 * s, yB - 26 * s, 2 * hBat + 16 * s, 42 * s, '#FFD54F', pIdx === 0)
    if (pIdx >= 1) dashRing(ctx, swX - hSw - 8 * s, yB - 26 * s, 2 * hSw + 16 * s, 38 * s, '#81C784', pIdx === 1)
    if (pIdx >= 2) dashRing(ctx, r1x - hRes - 8 * s, yT - 12 * s, 2 * hRes + 16 * s, 24 * s, '#FFB74D', pIdx === 2)
    if (pIdx >= 3) dashRing(ctx, r2x - hRes - 8 * s, yT - 12 * s, 2 * hRes + 16 * s, 24 * s, '#FFB74D', pIdx === 3)
    if (pIdx >= 4) ringMet(xR, midY, '#64B5F6', pIdx === 4)
    if (pIdx >= 5) {
      for (const [mx, my] of [[r1x, vTier], [r2x, vTier], [cx, vTotTier]]) ringMet(mx, my, '#81C784', false)
    }
  }
  if (step === 1 && !rev && on) {
    const inR = (a, b) => t >= a && t < b
    if (inR(TL1.I1, TL1.I2)) ringMet(xL, midY, '#7DD3FC', true)
    else if (inR(TL1.I2, TL1.I3)) ringMet(cx, yT, '#7DD3FC', true)
    else if (inR(TL1.I3, TL1.SUMI)) ringMet(xR, midY, '#7DD3FC', true)
    else if (inR(TL1.V1, TL1.V2)) ringMet(r1x, vTier, '#FFD54F', true)
    else if (inR(TL1.V2, TL1.VT)) ringMet(r2x, vTier, '#FFD54F', true)
    else if (inR(TL1.VT, TL1.SUMU)) ringMet(cx, vTotTier, '#FFD54F', true)
  }

  drawLegend(ctx, G, yB + 44 * s, on)
}

/* ==================== 并联舞台 ==================== */
function drawParallelStage(ctx, G, PG, step, t, ui, clock) {
  const { xL, xR, yT, yB, midY, bx1, bx2, vx, battX, swX, hRes, hMet, hBat, hSw, rY, aY, s } = PG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const rev = ui.manual
  const green = on ? '#7CB342' : '#546E7A'
  const fsL = 8.2

  /* 导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yT); ctx.lineTo(xR, yT)
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, midY - hMet)
  ctx.moveTo(xL, midY + hMet); ctx.lineTo(xL, yB)
  ctx.moveTo(bx1, yT); ctx.lineTo(bx1, yB)
  ctx.moveTo(bx2, yT); ctx.lineTo(bx2, yB)
  ctx.stroke()
  ctx.restore()

  /* 电压表并接引线 */
  ctx.save()
  ctx.strokeStyle = green; ctx.lineWidth = 1.5 * s + 0.4; ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(vx, yT); ctx.lineTo(vx, midY - hMet)
  ctx.moveTo(vx, midY + hMet); ctx.lineTo(vx, yB)
  ctx.stroke()
  ctx.restore()

  /* 电流方向箭头 */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, (bx1 + bx2) / 2, yB + 9, 'r', ac, sz)
    arrowHead(ctx, bx1 - 9, (yT + rY - hRes) / 2, 'u', ac, sz)
    arrowHead(ctx, bx2 - 9, (yT + rY - hRes) / 2, 'u', ac, sz)
    arrowHead(ctx, (bx1 + bx2) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, (xL + bx1) / 2, yT - 9, 'l', ac, sz)
    arrowHead(ctx, xL - 9, (yT + midY - hMet) / 2, 'd', ac, sz)
  }

  /* 流动点：干路低密度、支路按电流比 I:I₁:I₂ = 5:3:2 */
  if (on) {
    const g0 = 22
    const g1 = g0 * (I_P / I1_P)
    const g2 = g0 * (I_P / I2_P)
    const phase = clock * 28
    const segs = [
      { pts: [{ x: battX + hBat, y: yB }, { x: bx1, y: yB }], gap: g0 },
      { pts: [{ x: bx1, y: yB }, { x: bx2, y: yB }], gap: g2 },
      { pts: [{ x: bx1, y: yB }, { x: bx1, y: yT }], gap: g1 },
      { pts: [{ x: bx2, y: yB }, { x: bx2, y: yT }], gap: g2 },
      { pts: [{ x: bx2, y: yT }, { x: bx1, y: yT }], gap: g2 },
      { pts: [{ x: bx1, y: yT }, { x: xL, y: yT }], gap: g0 },
      { pts: [{ x: xL, y: yT }, { x: xL, y: yB }, { x: battX - hBat, y: yB }], gap: g0 },
    ]
    segs.forEach((sg) => dotsAlong(ctx, sg.pts, { gap: sg.gap, phase, color: '#FFD54F', r: 1.7, alpha: 0.9, rev: true }))
    segs.forEach((sg) => dotsAlong(ctx, sg.pts, { gap: sg.gap, phase, color: '#FF5252', r: 2.3 }))
  }

  /* 元件 */
  symResistor(ctx, bx1, rY, { scale: s, ink, axis: 'v', fill: '#0E1A2E' })
  symResistor(ctx, bx2, rY, { scale: s, ink, axis: 'v', fill: '#0E1A2E' })
  symMeter(ctx, bx1, aY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
  symMeter(ctx, bx2, aY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
  symMeter(ctx, xL, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : ink, fill: '#0E1A2E' })
  symMeter(ctx, vx, midY, { kind: 'V', scale: s, ink: on ? '#A5D6A7' : ink, fill: '#0E1A2E' })
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#FFE082' : ink)

  /* 标注 */
  txt(ctx, '电源 3.0 V', battX, yB + 21 * s + 4, { color: '#B0BEC5', fs: fsL, weight: 800, align: 'center' })
  const leverTxt = ui.lever >= 0.999 ? '闭合' : ui.lever <= 0.001 ? '断开' : '…'
  txt(ctx, `开关（${leverTxt}）`, swX, yB + 21 * s + 4, { color: '#B0BEC5', fs: fsL, weight: 800, align: 'center' })
  txt(ctx, `R₁ = ${R1} Ω`, bx1 + hRes + 6 * s, rY, { color: '#B0BEC5', fs: fsL, weight: 800 })
  txt(ctx, `R₂ = ${R2} Ω`, bx2 - hRes - 6 * s, rY, { color: '#B0BEC5', fs: fsL, weight: 800, align: 'right' })

  if (rev || t >= TL2.A1) txt(ctx, `I₁ = ${f3(ui.I1)} A`, bx1 - hMet - 6 * s, aY, { color: on ? '#7DD3FC' : '#78909C', fs: fsL, weight: 800, align: 'right' })
  if (rev || t >= TL2.A2) txt(ctx, `I₂ = ${f3(ui.I2)} A`, bx2 - hMet - 6 * s, aY, { color: on ? '#7DD3FC' : '#78909C', fs: fsL, weight: 800, align: 'right' })
  if (rev || t >= TL2.ATOT) txt(ctx, `I = ${f2(ui.Itot)} A`, xL + hMet + 7 * s, midY, { color: on ? '#81C784' : '#78909C', fs: fsL, weight: 800 })
  else txt(ctx, '干路', xL + hMet + 7 * s, midY, { color: '#78909C', fs: fsL, weight: 800 })
  const vTxt = (rev || t >= TL2.V) ? `U = ${f2(ui.U)} V` : 'U = —'
  txt(ctx, vTxt, vx, midY + hMet + 9 * s, { color: on ? '#FFD54F' : '#78909C', fs: fsL, weight: 800, align: 'center' })

  /* 高亮圈 */
  if (!rev && on) {
    const inR = (a, b) => t >= a && t < b
    const ringMet = (mx, my, col) => dashRing(ctx, mx - hMet - 7 * s, my - hMet - 7 * s, 2 * hMet + 14 * s, 2 * hMet + 14 * s, col, true)
    if (inR(TL2.V, TL2.A1)) ringMet(vx, midY, '#FFD54F')
    else if (inR(TL2.A1, TL2.A2)) ringMet(bx1, aY, '#7DD3FC')
    else if (inR(TL2.A2, TL2.ATOT)) ringMet(bx2, aY, '#7DD3FC')
    else if (inR(TL2.ATOT, TL2.SUM)) ringMet(xL, midY, '#81C784')
  }

  drawLegend(ctx, G, yB + 42 * s, on)
}

/* ==================== 第 ④ 步：对比表 ==================== */
function miniSeriesIcon(ctx, cx, cy, col) {
  ctx.save()
  ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'
  ctx.beginPath()
  // 单回路：顶边留出两个电阻的位置
  ctx.moveTo(cx - 10, cy - 5); ctx.lineTo(cx - 7, cy - 5)
  ctx.moveTo(cx - 2, cy - 5); ctx.lineTo(cx + 1, cy - 5)
  ctx.moveTo(cx + 6, cy - 5); ctx.lineTo(cx + 10, cy - 5)
  ctx.lineTo(cx + 10, cy + 5); ctx.lineTo(cx - 10, cy + 5); ctx.lineTo(cx - 10, cy - 5)
  ctx.stroke()
  ctx.fillStyle = '#12233E'
  for (const bx of [-7, 1]) {
    ctx.fillRect(cx + bx, cy - 7, 5, 4); ctx.strokeRect(cx + bx, cy - 7, 5, 4)
  }
  ctx.restore()
}
function miniParallelIcon(ctx, cx, cy, col) {
  ctx.save()
  ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.lineJoin = 'round'
  ctx.beginPath()
  // 上下两条导轨 + 左侧干路 + 两条竖直支路
  ctx.moveTo(cx - 10, cy - 5); ctx.lineTo(cx + 10, cy - 5)
  ctx.moveTo(cx - 10, cy + 5); ctx.lineTo(cx + 10, cy + 5)
  ctx.moveTo(cx - 10, cy - 5); ctx.lineTo(cx - 10, cy + 5)
  for (const bx of [-4, 4]) {
    ctx.moveTo(cx + bx, cy - 5); ctx.lineTo(cx + bx, cy - 2.5)
    ctx.moveTo(cx + bx, cy + 2.5); ctx.lineTo(cx + bx, cy + 5)
  }
  ctx.stroke()
  ctx.fillStyle = '#12233E'
  for (const bx of [-4, 4]) {
    ctx.fillRect(cx + bx - 2.5, cy - 2.5, 5, 5); ctx.strokeRect(cx + bx - 2.5, cy - 2.5, 5, 5)
  }
  ctx.restore()
}

function drawCompare(ctx, G, t) {
  const x0 = G.x0 + 2
  const w = G.stageW - 4
  const col0 = 54
  const cw = (w - col0) / 2
  const availTop = G.stageTop + 4
  const availBot = G.stageBot - 4
  const headH = 30, rowH = 50, gap = 8, warnH = 24, banH = 26
  const tableH = headH + 4 + rowH * 4 + 9
  const total = tableH + gap + warnH + 6 + banH
  const top = availTop + Math.max(0, (availBot - availTop - total) / 2)
  const cS = x0 + col0
  const cP = x0 + col0 + cw
  const accS = '#64B5F6'
  const accP = '#FFB74D'

  const cell = (x, y, cw2, h2, fill, stroke, lw = 1) => {
    rr(ctx, x, y, cw2, h2, 8)
    ctx.fillStyle = fill; ctx.fill()
    ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke()
  }

  /* 表头 */
  cell(x0, top, col0, headH, 'rgba(255,255,255,0.05)', 'rgba(255,255,255,0.14)')
  txt(ctx, '规律', x0 + col0 / 2, top + headH / 2 + 0.5, { color: '#90A4AE', fs: 8.6, weight: 900, align: 'center' })
  cell(cS, top, cw, headH, hexA(accS, 0.16), hexA(accS, 0.7), 1.2)
  miniSeriesIcon(ctx, cS + 17, top + headH / 2, accS)
  txt(ctx, '串联（一条路径）', cS + 33, top + headH / 2 + 0.5, { color: '#9BD8FF', fs: fitFs(ctx, '串联（一条路径）', 9.6, cw - 40, FONT, 900), weight: 900 })
  cell(cP, top, cw, headH, hexA(accP, 0.14), hexA(accP, 0.7), 1.2)
  miniParallelIcon(ctx, cP + 17, top + headH / 2, accP)
  txt(ctx, '并联（多条支路）', cP + 33, top + headH / 2 + 0.5, { color: '#FFCC80', fs: fitFs(ctx, '并联（多条支路）', 9.6, cw - 40, FONT, 900), weight: 900 })

  const ROWS = [
    {
      lab: '电流',
      s: ['I = I₁ = I₂', `三处都是 ${f2(I_S)} A（处处相等）`, '#7DD3FC'],
      p: ['I = I₁ + I₂', `${f3(I1_P)} + ${f3(I2_P)} = ${f3(I_P)} A`, '#7DD3FC'],
    },
    {
      lab: '电压',
      s: ['U = U₁ + U₂', `${f2(U1_S)} V + ${f2(U2_S)} V = ${f2(U_S)} V`, '#FFD54F'],
      p: ['U = U₁ = U₂', `两条支路都是 ${f2(U_P)} V`, '#FFD54F'],
    },
    {
      lab: '电阻',
      s: ['R = R₁ + R₂', `10 Ω + 15 Ω = ${Rs} Ω（更大）`, '#A5D6A7'],
      p: ['1/R = 1/R₁ + 1/R₂', `R = ${Rp} Ω（比任一支路小）`, '#A5D6A7'],
    },
    {
      lab: '分压·分流',
      s: ['U₁ : U₂ = R₁ : R₂', `大电阻分压多（R₂ → ${f2(U2_S)} V）`, '#FFB74D'],
      p: ['I₁ : I₂ = R₂ : R₁', `小电阻分流多（R₁ → ${f3(I1_P)} A）`, '#FFB74D'],
    },
  ]

  ROWS.forEach((row, i) => {
    const ry = top + headH + 4 + i * (rowH + 3)
    const rh = rowH
    const k = clamp01((t - TL3.R[i]) / 0.3)
    cell(x0, ry, col0, rh, 'rgba(255,255,255,0.03)', 'rgba(255,255,255,0.10)')
    txt(ctx, row.lab, x0 + col0 / 2, ry + rh / 2 + 0.5, { color: k > 0 ? '#CFD8DC' : '#546E7A', fs: row.lab.length > 3 ? 7.4 : 8.8, weight: 900, align: 'center' })
    for (const [cxL, col, pair] of [[cS, accS, row.s], [cP, accP, row.p]]) {
      const flash = k > 0 && k < 1 ? 1 - k : 0
      cell(cxL, ry, cw, rh, k > 0 ? hexA(col, 0.06 + 0.10 * flash) : 'rgba(255,255,255,0.025)', k > 0 ? hexA(col, 0.35 + 0.6 * flash) : 'rgba(255,255,255,0.08)', k > 0 ? 1.2 : 0.9)
      if (k <= 0) {
        txt(ctx, '· · ·', cxL + cw / 2, ry + rh / 2, { color: '#455A64', fs: 10, weight: 900, align: 'center' })
      } else {
        ctx.save()
        ctx.globalAlpha = k
        txt(ctx, pair[0], cxL + cw / 2, ry + rh * 0.32, { color: pair[2], fs: fitFs(ctx, pair[0], 10.2, cw - 14, FONT, 900), weight: 900, align: 'center' })
        txt(ctx, pair[1], cxL + cw / 2, ry + rh * 0.68, { color: '#B0BEC5', fs: fitFs(ctx, pair[1], 8.0, cw - 12), weight: 700, align: 'center' })
        ctx.restore()
      }
    }
  })

  /* 易错条 */
  const wy = top + tableH + gap
  const warnOn = t >= TL3.WARN
  cell(x0, wy, w, warnH, warnOn ? 'rgba(255,82,82,0.16)' : 'rgba(255,255,255,0.03)', warnOn ? 'rgba(255,138,128,0.8)' : 'rgba(255,255,255,0.10)', warnOn ? 1.3 : 0.9)
  const wtxt = warnOn ? '易错：串联电压不相等 · 并联电流不相等（只有两电阻相等时才相等）' : '想一想：串联的电压一定相等吗？并联的电流一定相等吗？'
  txt(ctx, wtxt, x0 + w / 2, wy + warnH / 2 + 0.5, { color: warnOn ? '#FF8A80' : '#78909C', fs: fitFs(ctx, wtxt, warnOn ? 8.8 : 8.2, w - 16), weight: 900, align: 'center' })

  /* 底部金色横幅 */
  const by = wy + warnH + 6
  const banOn = t >= TL3.CONC
  const btxt = banOn ? '串联：I 等 · U 和 · R 和 ｜ 并联：U 等 · I 和 · R 小' : '两条规律正在汇总…'
  cell(x0, by, w, banH, banOn ? 'rgba(255,213,79,0.16)' : 'rgba(255,255,255,0.03)', banOn ? 'rgba(255,213,79,0.7)' : 'rgba(255,255,255,0.10)', banOn ? 1.4 : 0.9)
  txt(ctx, btxt, x0 + w / 2, by + banH / 2 + 0.5, { color: banOn ? '#FFE082' : '#607D8B', fs: fitFs(ctx, btxt, 9.6, w - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', green = '#81C784', grey = '#78909C'
  if (step === 0) {
    const intro0 = !ui.manual
    return {
      tiles: intro0
        ? [['电流 I', '—', grey], ['R₁ 电压 U₁', '—', grey], ['总电压 U', '—', grey]]
        : [
          ['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey],
          ['R₁ 电压 U₁', `${f2(ui.U1)} V`, ui.on ? gold : grey],
          ['总电压 U', `${f2(ui.U)} V`, ui.on ? green : grey],
        ],
      status: intro0 ? '— 待闭合开关 · 先认识串联电路' : ui.on ? '● 通路 · 开关闭合，串联回路接通' : '○ 开关断开 · 无电流，先认识串联电路',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    return {
      tiles: [
        ['电流 I（三处）', `${f2(ui.I)} A`, ui.on ? blue : grey],
        ['分电压 U₁ / U₂', `${f2(ui.U1)} / ${f2(ui.U2)} V`, ui.on ? gold : grey],
        ['总电压 U', `${f2(ui.U)} V`, ui.on ? green : grey],
      ],
      status: ui.on ? '● 通路 · 串联：I 处处相等，U = U₁ + U₂' : '○ 断路 · 开关断开，电流为 0',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 2) {
    return {
      tiles: [
        ['干路电流 I', `${f2(ui.Itot)} A`, ui.on ? blue : grey],
        ['支路 I₁ / I₂', `${f3(ui.I1)} / ${f3(ui.I2)} A`, ui.on ? blue : grey],
        ['并联电压 U', `${f2(ui.U)} V`, ui.on ? gold : grey],
      ],
      status: ui.on ? '● 通路 · 并联：U₁ = U₂ = U，I = I₁ + I₂' : '○ 断路 · 开关断开，电流为 0',
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  const r = TL3.R
  return {
    tiles: [
      ['串联电流 I', t >= r[0] ? `${f2(I_S)} A` : '—', t >= r[0] ? blue : grey],
      ['并联电压 U', t >= r[1] ? `${f2(U_P)} V` : '—', t >= r[1] ? gold : grey],
      ['R串 / R并', t >= r[2] ? `${Rs} / ${Rp} Ω` : '—', t >= r[2] ? green : grey],
    ],
    status: t >= TL3.CONC ? '对比：串联 I 等·U 和 ｜ 并联 U 等·I 和' : '正在逐行对比两种接法…',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '串并联电路规律', x + 12, y + 15, { color: '#ECEFF1', fs: 11.4, weight: 900 })
  const sub = step <= 1 ? '串联：I = I₁ = I₂ · U = U₁ + U₂' : step === 2 ? '并联：U = U₁ = U₂ · I = I₁ + I₂' : '串联 ↔ 并联 · 对比'
  txt(ctx, sub, x + 12, y + 32, { color: '#90A4AE', fs: 8.0, weight: 700 })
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
      { t: '串联：R₁、R₂ 首尾相接，只有一条电流路径', col: '#CFD8DC' },
      { t: '电流表串联接入（测这条路径的电流）', col: '#7DD3FC' },
      { t: '电压表并联接入（V₁ 并 R₁、V₂ 并 R₂、V 并整段）', col: '#A5D6A7' },
      { t: '开关断开：I = 0.00 A，U₁ = U₂ = U = 0.00 V', col: '#90A4AE', mono: true },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '开关断开：I = 0.00 A（串联处处为 0）', col: '#90A4AE', mono: true },
        { t: 'U₁ = 0.00 V，U₂ = 0.00 V，U = 0.00 V', col: '#90A4AE', mono: true },
        { t: `闭合后：I = E/(R₁+R₂+r) = ${f2(E)}/${(Rs + rIn).toFixed(1)} ≈ ${f2(I_S)} A`, col: '#7DD3FC', mono: true },
        { t: `闭合后：U₁ ≈ ${f2(U1_S)} V，U₂ ≈ ${f2(U2_S)} V，U ≈ ${f2(U_S)} V`, col: '#FFD54F', mono: true },
      ]
    }
    return [
      { t: `I = E/(R₁+R₂+r) = ${f2(E)}/${(Rs + rIn).toFixed(1)} ≈ ${f2(I_S)} A`, col: '#7DD3FC', mono: true, big: true },
      { t: `电流：I₁ = I₂ = I₃ ≈ ${f2(I_S)} A（处处相等）`, col: '#CFD8DC' },
      { t: `电压：U₁ = IR₁ ≈ ${f2(U1_S)} V，U₂ = IR₂ ≈ ${f2(U2_S)} V`, col: '#FFD54F', mono: true },
      { t: `U = U₁ + U₂ ≈ ${f2(U_S)} V（= E − Ir）`, col: '#81C784', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '开关断开：I = I₁ = I₂ = 0.00 A', col: '#90A4AE', mono: true },
        { t: 'U = 0.00 V（两条支路电压都为 0）', col: '#90A4AE', mono: true },
        { t: `闭合后：R并 = R₁R₂/(R₁+R₂) = ${Rp} Ω`, col: '#CFD8DC', mono: true },
        { t: `闭合后：U = E·R并/(R并+r) ≈ ${f2(U_P)} V`, col: '#FFD54F', mono: true },
      ]
    }
    return [
      { t: `R并 = R₁R₂/(R₁+R₂) = 10×15/25 = ${Rp} Ω`, col: '#CFD8DC', mono: true },
      { t: `U = E·R并/(R并+r) = ${f2(E)}×${Rp}/${(Rp + rIn).toFixed(1)} ≈ ${f2(U_P)} V`, col: '#FFD54F', mono: true, big: true },
      { t: `I₁ = U/R₁ ≈ ${f3(I1_P)} A，I₂ = U/R₂ ≈ ${f3(I2_P)} A`, col: '#7DD3FC', mono: true },
      { t: `I = I₁ + I₂ ≈ ${f3(I1_P + I2_P)} A ≈ ${f2(I_P)} A ✓`, col: '#81C784', mono: true, big: true },
    ]
  }
  return [
    { t: `串联：I 相等（${f2(I_S)} A），U 相加（${f2(U1_S)}+${f2(U2_S)}=${f2(U_S)} V）`, col: '#7DD3FC' },
    { t: `并联：U 相等（${f2(U_P)} V），I 相加（${f3(I1_P)}+${f3(I2_P)}=${f3(I_P)} A）`, col: '#FFD54F' },
    { t: `串联 R = R₁+R₂ = ${Rs} Ω；并联 R = ${Rp} Ω（比支路小）`, col: '#A5D6A7' },
    { t: '串联分压与电阻成正比；并联分流与电阻成反比', col: '#FFB74D' },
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
  const x = G.panelX, w = G.PW, h = 64
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电路接法', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const actS = step <= 1 || step === 3
  const actP = step === 2 || step === 3
  const items = [
    ['串联', '首尾相接 · 一条路径', actS, '#64B5F6'],
    ['并联', '并排接 · 多条支路', actP, '#FFB74D'],
  ]
  const bw = (w - 22 - 8) / 2
  items.forEach(([name, sub, active, col], i) => {
    const bx = x + 11 + i * (bw + 8), by = y + 23, bh = 34
    rr(ctx, bx, by, bw, bh, 7)
    ctx.fillStyle = active ? hexA(col, 0.22) : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = active ? hexA(col, 0.95) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = active ? 1.6 : 0.9; ctx.stroke()
    txt(ctx, name, bx + bw / 2, by + 11, { color: active ? col : '#78909C', fs: 9.4, weight: 900, align: 'center' })
    txt(ctx, sub, bx + bw / 2, by + 25, { color: active ? '#ECEFF1' : '#607D8B', fs: fitFs(ctx, sub, 6.8, bw - 6), weight: 700, align: 'center' })
  })
  return y + h + 6
}

function dirCard(ctx, G, ui, y) {
  const x = G.panelX, w = G.PW, h = 58
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电流方向 vs 自由电子', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const on = ui.on
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'; ctx.beginPath(); ctx.arc(x + 15, y + 29, 3, 0, Math.PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'; ctx.beginPath(); ctx.arc(x + 15, y + 43, 2.6, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, '电流方向：电源外部 + 极 → − 极', x + 24, y + 29, { color: on ? '#FF8A80' : '#78909C', fs: 8.2, weight: 800 })
  txt(ctx, '自由电子：− 极 → + 极（反向）', x + 24, y + 43, { color: on ? '#FFE082' : '#78909C', fs: 8.2, weight: 800 })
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
  const fl = formulaLines(step, ui)
  y = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', fl)
  y = typeCard(ctx, G, step, y)
  y = dirCard(ctx, G, ui, y)
  let rt
  if (step === 0) rt = t >= TL0.SUM ? ['串联：元件首尾相接，只有一条电流路径', '#FFD54F', true] : ['继续看：串联电路里有哪些元件？', '#FFD54F', false]
  else if (step === 1) rt = !ui.on ? ['开关断开：I = 0、U = 0（断路）', '#90A4AE', true] : t >= TL1.CONC ? [`串联：I₁ = I₂ = I₃ = ${f2(I_S)} A，U = U₁ + U₂ = ${f2(U_S)} V`, '#66BB6A', true] : ['观察：三处电流与两段电压各是多少？', '#FFD54F', false]
  else if (step === 2) rt = !ui.on ? ['开关断开：I = 0 A、U = 0 V（断路）', '#90A4AE', true] : t >= TL2.CONC ? [`并联：U = ${f2(U_P)} V，I = I₁ + I₂ ≈ ${f2(I_P)} A`, '#66BB6A', true] : ['观察：支路电压、支路电流与干路电流的关系', '#FFD54F', false]
  else rt = t >= TL3.CONC ? ['串联 I 等 · U 和 ｜ 并联 U 等 · I 和', '#66BB6A', true] : ['对比两种接法：电流、电压、电阻各有什么规律？', '#FFD54F', false]
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊内容 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const hl = TL0.P.filter((v) => t >= v).length
    return [[`认识串联电路：${hl} / 6`, '#FFD54F'], [`开关${ui.on ? '闭合' : '断开'} · 点开关可通断`, ui.on ? '#81C784' : '#90A4AE']]
  }
  if (step === 1) {
    const rev = ui.manual
    if (t < TL1.V1 && !rev) {
      if (t < TL1.I1) return [[ui.on ? '闭合开关 → 通路（串联）' : '开关断开', ui.on ? '#66BB6A' : '#90A4AE']]
      const out = []
      if (t >= TL1.I1) out.push([`I₁ = ${f2(ui.I)} A`, '#7DD3FC'])
      if (t >= TL1.I2) out.push([`I₂ = ${f2(ui.I)} A`, '#7DD3FC'])
      if (t >= TL1.I3) out.push([`I₃ = ${f2(ui.I)} A`, '#7DD3FC'])
      if (t >= TL1.SUMI) out.push(['处处相等 ✓', '#81C784'])
      return out
    }
    if (t >= TL1.SUMU || rev) {
      return [[`I₁=I₂=I₃=${f2(ui.I)} A`, '#7DD3FC'], [`U₁ = ${f2(ui.U1)} V`, '#FFD54F'], [`U₂ = ${f2(ui.U2)} V`, '#FFD54F'], [`U = ${f2(ui.U)} V ✓`, '#81C784']]
    }
    const out = [[`I = ${f2(ui.I)} A（三处相等）`, '#7DD3FC']]
    if (t >= TL1.V1 || rev) out.push([`U₁ = ${f2(ui.U1)} V`, '#FFD54F'])
    if (t >= TL1.V2 || rev) out.push([`U₂ = ${f2(ui.U2)} V`, '#FFD54F'])
    if (t >= TL1.VT || rev) out.push([`U = ${f2(ui.U)} V`, '#FFD54F'])
    return out
  }
  if (step === 2) {
    const rev = ui.manual
    if (t >= TL2.SUM || rev) {
      return [[`U = ${f2(ui.U)} V`, '#FFD54F'], [`I₁ = ${f3(ui.I1)} A`, '#7DD3FC'], [`I₂ = ${f3(ui.I2)} A`, '#7DD3FC'], [`I = ${f2(ui.Itot)} A = I₁+I₂`, '#81C784']]
    }
    const out = []
    if (t >= TL2.V || rev) out.push([`U = ${f2(ui.U)} V（支路电压相等）`, '#FFD54F'])
    if (t >= TL2.A1 || rev) out.push([`I₁ = ${f3(ui.I1)} A`, '#7DD3FC'])
    if (t >= TL2.A2 || rev) out.push([`I₂ = ${f3(ui.I2)} A`, '#7DD3FC'])
    if (t >= TL2.ATOT || rev) out.push([`I = ${f2(ui.Itot)} A`, '#81C784'])
    if (!out.length) out.push([ui.on ? '闭合开关 → 通路（并联）' : '开关断开', ui.on ? '#66BB6A' : '#90A4AE'])
    return out
  }
  return []
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], CHIPS[step])

  /* 底部旁白字幕 */
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci]}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, capMaxW), weight: 700 })

  if (step <= 1) {
    const SG = seriesGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    drawSeriesStage(ctx, G, SG, step, t, ui, clock)
  } else if (step === 2) {
    const PG = parallelGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    drawParallelStage(ctx, G, PG, step, t, ui, clock)
  } else {
    drawCompare(ctx, G, t)
  }
  if (!L.narrow) drawPanel(ctx, G, step, t, ui)
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第十五章 电流和电路 / 第十六章 电压 电阻'
const GOLD_D = '#B26A00'

function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render(
    { id: `pal-${type}`, closed: true, showRead: false, f: 0.4 },
    { bright: 0.55, frac: 0.35, I: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function SeriesParallelScene() {
  const { compact, portrait } = useStageLayout()
  /* 手机横屏藏掉全局「⤢ 全览」浮钮与双指提示（否则压住侧栏脚注 / Tab2 器材栏下端）；桌面不动 */
  useHideMobileFit(compact)
  const sideScrollRef = useRef(null)
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, userSw: null, wireColor: '#F44336' })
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
      if (s.run && !s.paused) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const ui = stateOf(s.step, s.t, s.userSw)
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
          drawScene(ctx, L, s.step, s.t, ui, s.clock)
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.userSw === null ? 'a' : s.userSw ? 'c' : 'o'}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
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
  const ui = stateOf(step, t, s.userSw)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      cur.userSw = null
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：点在开关上 → 手动通断（▶ 演示 / 切步骤 恢复自动） */
  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step === 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    let hit = false
    if (cur.step <= 1) {
      const SG = seriesGeom(G)
      hit = Math.abs(dx - SG.swX) <= SG.hSw + 12 * SG.s && Math.abs(dy - SG.yB) <= 26 * SG.s
    } else {
      const PG = parallelGeom(G)
      hit = Math.abs(dx - PG.swX) <= PG.hSw + 12 * PG.s && Math.abs(dy - PG.yB) <= 26 * PG.s
    }
    if (!hit) return
    const st = stateOf(cur.step, cur.t, cur.userSw)
    cur.userSw = !st.on
    if (!cur.run) { cur.run = true; cur.t = 0; cur.dinged = false }
    lastKey.current = ''
    bump()
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  // 侧栏 live 卡（3 项，与画布读数同源；手机横屏用短标签）
  let liveItems
  if (step === 0) {
    const intro0 = !ui.manual
    liveItems = intro0
      ? [
        ['电流 I', '—', '#78909C', '电流 I'],
        ['R₁ 电压 U₁', '—', '#78909C', 'U₁'],
        ['总电压 U', '—', '#78909C', '总电压 U'],
      ]
      : [
        ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
        ['R₁ 电压 U₁', `${f2(ui.U1)} V`, ui.on ? GOLD_D : '#78909C', 'U₁'],
        ['总电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', '总电压 U'],
      ]
  } else if (step === 1) {
    liveItems = [
      ['电流 I（三处）', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', '电流 I'],
      ['分电压 U₁ / U₂', `${f2(ui.U1)} / ${f2(ui.U2)} V`, ui.on ? GOLD_D : '#78909C', 'U₁ / U₂'],
      ['总电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', '总电压 U'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['干路电流 I', `${f2(ui.Itot)} A`, ui.on ? '#1565C0' : '#78909C', '干路 I'],
      ['支路 I₁ / I₂', `${f3(ui.I1)} / ${f3(ui.I2)} A`, ui.on ? '#1565C0' : '#78909C', '支路 I'],
      ['并联电压 U', `${f2(ui.U)} V`, ui.on ? GOLD_D : '#78909C', '电压 U'],
    ]
  } else {
    liveItems = [
      ['串联电流 I', t >= TL3.R[0] ? `${f2(I_S)} A` : '—', t >= TL3.R[0] ? '#1565C0' : '#78909C', '串联 I'],
      ['并联电压 U', t >= TL3.R[1] ? `${f2(U_P)} V` : '—', t >= TL3.R[1] ? GOLD_D : '#78909C', '并联 U'],
      ['R串 / R并', t >= TL3.R[2] ? `${Rs} / ${Rp} Ω` : '—', t >= TL3.R[2] ? '#2E7D32' : '#78909C', 'R串 / R并'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '串并联电路规律'

  if (tab === 2) {
    /* Tab2：完全保留 BuilderSVG 自由搭建台（保持原样冻结） */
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
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。串联把两电阻首尾相接；并联让两电阻两端并在一起。轻点开关通断，双击电表看读数，双击器材删除（电脑可按 Delete）；轻点开关本体就是通断。"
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
            <canvas ref={canvasRef} style={styles.canvasAbs} onPointerDown={onCanvasDown} data-t={t.toFixed(2)} data-done={done ? '1' : '0'} data-run={s.run ? '1' : '0'} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div ref={sideScrollRef} style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '串并联电路' : '⚡ 串并联电路规律 · 电流与电压'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '串联 I 等 U 和 · 并联 U 等 I 和' : RIGHT_TIP}</div>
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
              <div style={styles.manualHint}>手动模式：已点击开关（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 SimpleCircuitScene 同一套）          */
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
