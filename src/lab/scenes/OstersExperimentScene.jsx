import React, { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import InfoDock from '../ui/InfoDock'
import BuilderPalette from '../ui/BuilderPalette'
import BuilderSVG from '../simple3d/BuilderSVG.jsx'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { TYPES } from './electricSvgInstruments.js'
import { CFG } from '../engine/electricLab.js'
import { symBattery, symMeter, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'
import { wireB, needleAngleDeg, osterPoints } from './elecModel.js'

/**
 * OstersExperimentScene — 电流的磁效应（奥斯特实验）（电学第 9 项，沿用暗场四步模板）
 *
 * Tab1 📊 实验演示：暗场四步
 *   ① 认器材与接法：电池组 → 开关 → 电流表（3 A 档）→ 滑变 → 奥斯特实验板（直导线 + 磁针）；
 *      导线沿南北方向放，磁针先指南北，开关断开
 *   ② 通电：合闸 I = 0.30 A（滑片在保护位 10 Ω）→ 磁针从南北偏开 12°（B = 6.6 μT < 地磁 30 μT）；
 *      断开 → 磁场消失，磁针回南北（这是「电生磁」最直接的证据）
 *   ③ 加大电流 + 换向：Rr 10 → 3 → 1 Ω，I 0.30 → 0.96 → 2.65 A，θ 12° → 35° → 63°；
 *      断电对调电源两极再合闸 → 磁针反向偏，磁感线由逆时针变顺时针
 *   ④ 结论：安培定则（⊙ 逆时针 / ⊗ 顺时针）+ 数据表 + B ∝ I、B ∝ 1/r + 两个易错
 *   画布可点开关通断、点电池换向、拖滑片改电流（「▶ 演示」或切步恢复自动）
 *
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 实物）。本项按「Tab2 开工体检」6 条：
 *   器材栏正名（小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计 / 奥斯特实验板）+ hint 落到本课操作；
 *   并修了共享件 `electricSvgInstruments.js` 里奥斯特板「透视层把垂直穿板面的导线画成横向直导线 + 横向箭头」
 *   的自相矛盾（见 docs/references/ostersExperiment/tab2.md）
 *
 * 物理口径（全部由 CFG + elecModel 派生，画面不写死读数）：
 *   I = E/(Rr + R导线 + R表 + r)，滑变有效行程 1 ~ 10 Ω（0 Ω 时约 23 A，远超 3 A 档）；
 *   B = μ0I/2πr（r = 9 mm，磁针到导线轴线）；θ = arctan(B/B地)，B地 = 30 μT。
 */

/* ==================== 口径：电源 / 电表 / 滑变 / 直导线全部取 CFG ==================== */
const E = CFG.VS.V                     // 3.0 V
const rIn = CFG.VS.r                   // 0.1 Ω
const RMAX = CFG.RHEO_MAX              // 10 Ω
const AMM_FS = CFG.AMM_FS              // 0.6 A（0.6A 柱，本课不够用）
const AMM_FS3 = 3                      // 3 A 柱（本课用这一档）
const PTS = osterPoints(CFG)
const R_MIN = PTS.rMin                 // 滑变有效下限 1 Ω
const SMALL = PTS.small                // 滑片最右（保护位）：0.296 A / 12.4°
const MIDPT = PTS.mid                  // 中间：0.958 A / 35.4°
const BIG = PTS.big                    // 滑片最左：2.655 A / 63.0°

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const f0 = (v) => v.toFixed(0)

const rOf = (Rr) => clamp01((Rr - R_MIN) / (RMAX - R_MIN))   // 滑片位置：0 = 最左（1 Ω）、1 = 最右（10 Ω）
const RrOf = (r) => R_MIN + clamp01(r) * (RMAX - R_MIN)
const currentOf = (r) => E / (RrOf(r) + PTS.fixed)
const B_uT = (I) => wireB(I) * 1e6
const thetaOf = (I) => needleAngleDeg(I)
const rad = (d) => (d * Math.PI) / 180

function posLabel(r) {
  if (r >= 0.985) return `滑片在最右端 B（接入 ${f0(RMAX)} Ω，保护位）`
  if (r <= 0.015) return `滑片在最左端 A（接入 ${f0(R_MIN)} Ω，不能再小）`
  return `滑片位置：距 A 端 ${Math.round(r * 100)}%`
}

/* ==================== 时间轴 ==================== */
const DUR = [9.0, 8.8, 12.0, 9.6]
const TL0 = { P: [0.7, 2.1, 3.5, 4.9, 6.3], SUM: 7.6 }
const TL1 = { CLOSE: 1.0, CLOSE1: 1.16, TH: 2.2, OFF: 4.4, OFF1: 4.56, CONC: 6.6 }
const TL2 = { M1: [0.5, 1.5], P1: 1.9, M2: [2.3, 3.3], P2: 3.9, OFF: 4.6, OFF1: 4.8, REV: 5.0, CLOSE2: 5.5, CLOSE2_1: 5.7, P3: 7.4, CONC: 10.2 }
const TL3 = { A: 0.8, B: 2.4, C: 4.0, WARN: 5.6, CONC: 7.2 }

const TOP_TITLE = [
  '① 认识器材与接法：直导线沿南北方向放，磁针先指南北，再通电',
  `② 通电：磁针偏开 ${f1(SMALL.theta)}° —— 导线周围有了磁场（B = ${f1(B_uT(SMALL.I))} μT）`,
  `③ 加大电流再换向：偏角 ${f1(SMALL.theta)}° → ${f1(BIG.theta)}°，换向后反向偏`,
  '④ 结论：磁感线是同心圆（安培定则），B 随 I 增大、随距离减小',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 通电偏转' },
  { short: '③ 改电流·换向' },
  { short: '④ 得结论' },
]
const CHIPS = [
  [`电池组 ${f2(E)} V`, `滑变 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω`, `电流表 ${AMM_FS3} A 档`, '奥斯特实验板', '磁针距导线 9 mm'],
  ['导线南北放', `I = ${f2(SMALL.I)} A`, `B = ${f1(B_uT(SMALL.I))} μT`, `θ = ${f1(SMALL.theta)}°`],
  [`I ${f2(SMALL.I)} → ${f2(BIG.I)} A`, `θ ${f1(SMALL.theta)}° → ${f1(BIG.theta)}°`, '⊙ 逆时针 / ⊗ 顺时针'],
  ['安培定则', 'B ∝ I', 'B ∝ 1/r'],
]
const EL_NAMES = ['电池组', '开关', '电流表（3 A 档）', '滑动变阻器', '奥斯特实验板']

/** 顶部数据条：②、③ 两步随实时状态变（断电时要立刻显示 0，不能留静态读数） */
function chipsOf(step, ui) {
  if (step === 1) {
    return ['导线南北放',
      ui.on ? `I = ${f2(ui.I)} A` : '开关断开',
      ui.on ? `θ = ${f1(ui.theta)}°` : 'θ = 0°（回南北）',
      ui.on ? `B = ${f1(B_uT(ui.I))} μT` : 'B = 0']
  }
  if (step === 2) {
    return [`Rr = ${f1(ui.Rr)} Ω`,
      ui.on ? `I = ${f2(ui.I)} A` : '已断电',
      ui.on ? `θ = ${f1(ui.theta)}°` : 'θ = 0°',
      ui.rev ? '⊗ 已换向（顺时针）' : '⊙ 穿出板面（逆时针）']
  }
  return CHIPS[step]
}

const STEP_CANVAS = [
  [
    '回路：电池组 → 开关 → 电流表（3 A 档）→ 滑动变阻器 → 奥斯特实验板上的直导线',
    '直导线**垂直穿过板面**，板面上下的两小磁针用来「显示」导线周围的磁场（转换法）',
    '导线必须沿南北方向放：地磁本来就让磁针指南北，先把它「归零」，通电后偏转才看得出来',
    '滑片先放在最右端 B（接入 10 Ω）：电流最小，保护电表（直导线只有 0.02 Ω）',
  ],
  [
    `闭合开关：I = E/(Rr + R导线 + R表 + r) = ${f2(E)}/(10 + 0.02 + 0.01 + 0.1) ≈ ${f2(SMALL.I)} A`,
    `小磁针立刻偏开 ${f1(SMALL.theta)}°：N 极不再指南北 —— 导线周围有了磁场`,
    `为什么偏得不多：B = ${f1(B_uT(SMALL.I))} μT，比地磁 30 μT 还小，合磁场只偏一点`,
    '断开开关：磁感线消失，磁针又指回南北 —— 这就是「电生磁」最直接的证据',
  ],
  [
    '把滑片向左移（接入 3 Ω）：I ≈ 0.96 A，磁针偏角增到 35° —— 电流越大，磁场越强',
    `继续移到最左端 A（接入 ${f0(R_MIN)} Ω，不能再小）：I = ${f2(BIG.I)} A，偏角 ${f1(BIG.theta)}°`,
    '断开开关，把电池两极对调（换向）再闭合：磁针向**相反方向**偏，磁感线由逆时针变顺时针',
    '比一比：电流约 9 倍，偏角只有约 5 倍 —— 偏角不与电流成正比（tanθ ∝ I）',
  ],
  [
    `数据表：I = ${f2(SMALL.I)} / ${f2(MIDPT.I)} / ${f2(BIG.I)} A → B = ${f1(B_uT(SMALL.I))} / ${f1(B_uT(MIDPT.I))} / ${f1(B_uT(BIG.I))} μT`,
    `同一点：B 与 I 成正比（${f2(BIG.I / SMALL.I)} 倍电流 → ${f1(B_uT(BIG.I) / B_uT(SMALL.I))} 倍 B）`,
    '磁感线是以导线为圆心的**同心圆**，越远越稀 ⇒ B 随距离 r 增大而减小（B ∝ 1/r）',
    '方向由电流方向定：⊙（电流穿出板面）→ 逆时针；⊗（穿入板面）→ 顺时针（安培定则）',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '观察**通电导线周围是否存在磁场**、磁场方向跟**电流方向**的关系（奥斯特实验），并用小磁针把看不见的磁场「显示」出来。',
  principle: [
    '**① 电流的磁效应**：1820 年奥斯特发现，通电导线周围存在磁场 —— 方向由**电流方向**决定，强弱由**电流大小**和**到导线的距离**决定。',
    '**② 安培定则（右手螺旋定则）**：右手握导线，**拇指指电流方向**，四指弯曲的方向就是磁感线的环绕方向（＝小磁针 **N 极**所指方向）。',
    '**③ 转换法**：磁场看不见，用**小磁针的指向**显示 B 的方向；用**偏角的大小**粗略反映 B 的强弱。',
    `**④ 定量（衔接高中）**：\`B = μ0I/2πr\`；地磁水平分量取 30 μT ⇒ 偏角 \`θ = arctan(B/B地)\`。本演示 r = 9 mm：${f2(SMALL.I)} A → ${f1(B_uT(SMALL.I))} μT → ${f1(SMALL.theta)}°；${f2(BIG.I)} A → ${f1(B_uT(BIG.I))} μT → ${f1(BIG.theta)}°。`,
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、电流表（**${AMM_FS3} A 档**）、滑动变阻器（0 ~ ${f0(RMAX)} Ω）、奥斯特实验板（一段垂直穿板面的直导线 + 上下两支小磁针）、导线。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、小灯泡、开关、电阻 5Ω、滑变（0 ~ 10 Ω）、灵敏电流计、电流表、电压表、**奥斯特实验板**，自由选取、连线搭建。',
    `**③ 为什么必须用 ${AMM_FS3} A 档**：直导线只有 ${CFG.OSTER_WIRE_R} Ω，串上滑变后电流仍在 ${f2(SMALL.I)} ~ ${f2(BIG.I)} A，接 ${AMM_FS} A 柱会打表。`,
    '**④ 为什么导线要南北放**：地磁场本来就让磁针指南北；导线东西放时，通电产生的磁场与地磁方向「打架」，偏转被掩盖。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 5 件器材 —— **电池组 → 开关 → 电流表 → 滑动变阻器 → 奥斯特实验板**。',
      '看清结构：板上是一段**垂直穿板面**的直导线，板面上下的磁针用来显示它的磁场。',
      '导线**沿南北方向**放，磁针静止时 N 极指北（先「归零」地磁影响）。',
      '滑片先放到**最右端 B**（接入 10 Ω），闭合前电流最小，保护电表。',
    ],
    [
      '点「▶ 演示」：闭合开关（滑片在保护位 10 Ω）。',
      `读数 **I ≈ ${f2(SMALL.I)} A**：小磁针从南北偏开 **${f1(SMALL.theta)}°** —— 通电导线周围有磁场。`,
      `B 只有 ${f1(B_uT(SMALL.I))} μT（地磁 30 μT），所以偏角不大；断电磁针立刻回南北。`,
      '这一步的结论只有一句：**通电导线周围存在磁场**（电生磁）。',
    ],
    [
      '点「▶ 演示」：滑片向左移到接入 3 Ω → I ≈ 0.96 A，偏角增到 **35°**。',
      `继续移到最左端 A（接入 ${f0(R_MIN)} Ω，**不能再小**）→ I = ${f2(BIG.I)} A，偏角 **${f1(BIG.theta)}°**。`,
      '断电后把电池两极**对调**（换向）再闭合：磁针向**相反方向**偏 —— 磁场方向由电流方向决定。',
      `比一比：电流 ${f2(BIG.I / SMALL.I)} 倍，偏角只 ${f1(BIG.theta / SMALL.theta)} 倍 —— 偏角不与电流成正比。`,
    ],
    [
      `数据表：I ${f2(SMALL.I)} / ${f2(MIDPT.I)} / ${f2(BIG.I)} A → B ${f1(B_uT(SMALL.I))} / ${f1(B_uT(MIDPT.I))} / ${f1(B_uT(BIG.I))} μT → θ ${f1(SMALL.theta)}° / ${f1(MIDPT.theta)}° / ${f1(BIG.theta)}°。`,
      `同一点上 B ∝ I（电流 ${f2(BIG.I / SMALL.I)} 倍 → B ${f1(B_uT(BIG.I) / B_uT(SMALL.I))} 倍）；离导线越远 B 越小（B ∝ 1/r）。`,
      '方向用**安培定则**判断：⊙（电流穿出板面）→ 逆时针；⊗（穿入）→ 顺时针。',
      '易错：把偏角当成与电流成正比；把「磁针 N 极指向」说成「S 极指向」；忘了导线要南北放。',
    ],
  ],
  notes: [
    [
      '导线必须**沿南北方向**放，磁针先静止指北，通电后偏转才看得出来。',
      '连、拆电路时开关必须**断开**；滑片先置**阻值最大处**再闭合。',
      '⚠ 直导线电阻只有 0.02 Ω，**必须串滑变限流**，否则电池近似短路。',
    ],
    [
      `⚠ 本课电流最大 ${f2(BIG.I)} A，电流表必须接 **${AMM_FS3} A 柱**；接 ${AMM_FS} A 柱会打表。`,
      '通电时间要短：导线发热会烫手，也会让电阻变大。',
      '磁针要能自由转动，别让它碰到导线或桌面。',
    ],
    [
      `滑变接入电阻**不得小于 ${f0(R_MIN)} Ω**：再小电流超过 ${AMM_FS3} A 量程（0 Ω 时约 23 A）。`,
      '换向要**先断开开关**，再对调电源两极，不能带电拆线。',
      '比较时只改一个条件：比电流就保持方向不变，看方向就保持电流不变。',
    ],
    [
      '**通电直导线周围的磁场没有 N/S 极**（磁感线是闭合的圆），不要和条形磁铁、电磁铁混。',
      '易错：把「磁针偏转方向」直接说成「磁场方向」—— 磁针 **N 极**所指才是 B 的方向。',
      '⚠ 偏角不与电流成正比：`tanθ ∝ I`，θ 本身不是（0.30 A 偏 12°、2.65 A 偏 63°，电流 9 倍角度 5 倍）。',
    ],
  ],
  conclusion: [
    '器材与接法：电池组、开关、电流表（**3 A 档**）、滑变、奥斯特实验板**串联**；导线沿**南北**方向放，磁针先指南北。',
    `通电 → 磁针偏转（${f2(SMALL.I)} A 时偏 **${f1(SMALL.theta)}°**）⇒ **通电导线周围存在磁场**；断电磁针回南北。`,
    `加大电流：${f2(SMALL.I)} → ${f2(BIG.I)} A，偏角 ${f1(SMALL.theta)}° → **${f1(BIG.theta)}°**（B ${f1(B_uT(SMALL.I))} → ${f1(B_uT(BIG.I))} μT）⇒ 同一点 **B ∝ I**；换向 ⇒ 磁针**反向**偏转。`,
    '磁场方向用**安培定则**判断：⊙ → 逆时针、⊗ → 顺时针；磁感线是以导线为圆心的**同心圆**，越远越弱（B ∝ 1/r）。',
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：通电看磁针偏转', '▶ 演示：加大电流与换向', '▶ 演示：结论与数据'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：电池组 E = ${f2(E)} V、r = ${rIn} Ω、滑变 0 ~ ${f0(RMAX)} Ω（本课有效行程 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω）、电流表内阻 ${CFG.AMM_R} Ω、直导线 ${CFG.OSTER_WIRE_R} Ω（全部由引擎 CFG 派生）。I = E/(Rr + ${f2(PTS.fixed)} Ω)：滑片最右 Rr = ${f0(RMAX)} Ω → I = ${f2(SMALL.I)} A（保护位），中间 3 Ω → ${f2(MIDPT.I)} A，最左 Rr = ${f0(R_MIN)} Ω → I = ${f2(BIG.I)} A（${AMM_FS3} A 档内；若真到 0 Ω 会到 23 A，严禁）。磁场 B = μ0I/2πr，r = 9 mm（磁针到导线轴线）；地磁水平分量取 30 μT，磁针偏离南北的角 θ = arctan(B/B地)：${f2(SMALL.I)} A → ${f1(B_uT(SMALL.I))} μT → ${f1(SMALL.theta)}°，${f2(BIG.I)} A → ${f1(B_uT(BIG.I))} μT → ${f1(BIG.theta)}°。板面为放大示意图，偏角按上述公式实算。画面可点开关通断、点电池换向、拖滑片改电流（「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：E = ${f2(E)} V、滑变 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω、直导线 ${CFG.OSTER_WIRE_R} Ω。I = ${f2(SMALL.I)} / ${f2(MIDPT.I)} / ${f2(BIG.I)} A → B = ${f1(B_uT(SMALL.I))} / ${f1(B_uT(MIDPT.I))} / ${f1(B_uT(BIG.I))} μT（B = μ0I/2πr，r = 9 mm）→ θ = ${f1(SMALL.theta)}° / ${f1(MIDPT.theta)}° / ${f1(BIG.theta)}°（θ = arctan(B/30 μT)）。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第二十章 电与磁 · 第 2 节 电生磁'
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
 * 下横线 电池组 → 奥斯特实验板（两根引线）→ 开关；板浮在回路中央
 */
function loopGeom(G) {
  const availTop = G.stageTop + 4
  const availH = G.stageBot - availTop
  let loopW = Math.min(G.stageW - 34, 620)
  let s = Math.max(0.72, Math.min(1.3, Math.min(loopW / 380, availH / 300)))
  let loopH = Math.round(Math.min(loopW * 0.88, availH - 96 * s))
  for (; loopW >= 240 && loopH < 186 * s; loopW -= 8) {
    s = Math.max(0.72, Math.min(1.3, Math.min(loopW / 380, availH / 300)))
    loopH = Math.round(Math.min(loopW * 0.88, availH - 96 * s))
  }
  const span = Math.min(availH, loopH + 96 * s)
  const contentTop = availTop + Math.max(0, (availH - span) / 2)
  const yT = contentTop + 34 * s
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
  const battX = xL + loopW * 0.12
  const swX = xL + loopW * 0.88
  /* 奥斯特板：浮在回路中央（上避开滑变箱、下避开底边标注） */
  const topLim = yBoxBot + 10 * s
  const botLim = yB - 22 * s
  const boardH = Math.max(96 * s, Math.min(botLim - topLim, loopW * 0.62, 268 * s))
  const boardW = Math.min(loopW * 0.74, boardH * 1.45, 300 * s)
  const bx = cx
  const by = (topLim + botLim) / 2
  const boardBot = by + boardH / 2
  const leadL = bx - boardW * 0.21
  const leadR = bx + boardW * 0.21
  const gap = 15 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return {
    loopW, loopH, s, cx, xL, xR, yT, yB, midY, RW, bxL, bxR, boxH, yBoxTop, yBox, yBoxBot, jog,
    hMet, hBat, hSw, battX, swX, gap, pMin, pMax,
    bx, by, boardW, boardH, boardBot, leadL, leadR,
  }
}

/** 电流路径（红点：电源 + → 沿下边 → 板左引线 → 板 → 板右引线 → 开关 → 电流表 ↑ → 滑变 ← → 回电源） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBat, hSw, battX, swX, bxL, bxR, jog, yBoxTop, yBox, leadL, leadR, boardBot } = LG
  return [
    { x: battX + hBat, y: yB },
    { x: leadL, y: yB }, { x: leadL, y: boardBot - 5 },
    { x: leadR, y: boardBot - 5 }, { x: leadR, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
    { x: xR, y: yB }, { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
/** 滑片位置（1 = 最右 B、接入最大；0 = 最左 A、接入 1 Ω） */
function sliderAuto(step, t) {
  if (step === 1) return 1
  if (step === 2) {
    const rMid = rOf(3)
    if (t <= TL2.M1[0]) return 1
    if (t < TL2.M1[1]) return 1 - smooth((t - TL2.M1[0]) / (TL2.M1[1] - TL2.M1[0])) * (1 - rMid)
    if (t <= TL2.M2[0]) return rMid
    if (t < TL2.M2[1]) return rMid * (1 - smooth((t - TL2.M2[0]) / (TL2.M2[1] - TL2.M2[0])))
    return 0
  }
  return 1
}

function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) {
    lever = user.sw !== null ? (user.sw ? 1 : 0)
      : t < TL1.OFF ? clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
        : clamp01(1 - (t - TL1.OFF) / (TL1.OFF1 - TL1.OFF))
  } else if (step === 2) {
    lever = user.sw !== null ? (user.sw ? 1 : 0)
      : t < TL2.OFF ? 1
        : t < TL2.CLOSE2 ? clamp01(1 - (t - TL2.OFF) / (TL2.OFF1 - TL2.OFF))
          : clamp01((t - TL2.CLOSE2) / (TL2.CLOSE2_1 - TL2.CLOSE2))
  }
  const on = lever >= 0.999
  const revAuto = step === 2 && t >= TL2.REV
  const rev = user.rev !== null ? !!user.rev : revAuto
  const r = step === 0 || step === 3 ? 1 : (user.r !== null ? clamp01(user.r) : sliderAuto(step, t))
  const Iw = currentOf(r)
  const I = on ? Iw : 0
  const theta = thetaOf(I)
  const sign = !on ? 0 : (rev ? -1 : 1)
  /* 手动模式：滑片要停在当前点，读数按当前电流算 */
  return {
    lever, on, rev, r, Rr: RrOf(r), I, Iw, theta, sign,
    B: B_uT(I),
    manual: user.sw !== null || user.r !== null || user.rev !== null,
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
  arrowAt(ctx, x, y, ang, col, size)
}

/** 任意方向角的箭头（磁感线切向用） */
function arrowAt(ctx, x, y, ang, col, size = 3.4) {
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

/* ==================== 奥斯特实验板（导线截面 + 同心圆磁感线 + 上下两支磁针） ==================== */

/** 导线截面：铜色圆 + ⊙（电流穿出板面）/ ⊗（穿入板面） */
function drawCoin(ctx, x, y, r, sign) {
  ctx.save()
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r)
  g.addColorStop(0, '#E8B06A'); g.addColorStop(1, '#B87333')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = '#8C5A2B'; ctx.lineWidth = 1.6
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  if (sign !== 0) {
    ctx.fillStyle = '#101B2C'
    ctx.beginPath(); ctx.arc(x, y, r * 0.82, 0, Math.PI * 2); ctx.fill()
    ctx.strokeStyle = '#F8FAFC'
    ctx.lineWidth = Math.max(1.3, r * 0.15)
    if (sign > 0) {
      ctx.beginPath(); ctx.arc(x, y, r * 0.46, 0, Math.PI * 2); ctx.stroke()
      ctx.fillStyle = '#F8FAFC'
      ctx.beginPath(); ctx.arc(x, y, r * 0.15, 0, Math.PI * 2); ctx.fill()
    } else {
      const d = r * 0.46
      ctx.beginPath(); ctx.moveTo(x - d * 0.7, y - d * 0.7); ctx.lineTo(x + d * 0.7, y + d * 0.7); ctx.stroke()
      ctx.beginPath(); ctx.moveTo(x + d * 0.7, y - d * 0.7); ctx.lineTo(x - d * 0.7, y + d * 0.7); ctx.stroke()
    }
  } else {
    ctx.strokeStyle = '#8C5A2B'; ctx.lineWidth = 1
    ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, Math.PI * 2); ctx.stroke()
  }
  ctx.restore()
}

/** 一支小磁针（白盘 + 刻度 + 红 N / 蓝 S + 中心轴） */
function drawCompass(ctx, x, y, r, ang, opt = {}) {
  ctx.save()
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, 2, x, y, r)
  g.addColorStop(0, 'rgba(250,252,255,0.96)'); g.addColorStop(1, 'rgba(214,226,240,0.92)')
  ctx.fillStyle = g
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
  ctx.strokeStyle = opt.live ? '#FFD54F' : 'rgba(150,175,200,0.75)'; ctx.lineWidth = opt.live ? 1.6 : 1.2
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.strokeStyle = 'rgba(120,150,180,0.5)'; ctx.lineWidth = 0.9
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a) * r * 0.80, y + Math.sin(a) * r * 0.80)
    ctx.lineTo(x + Math.cos(a) * r * 0.94, y + Math.sin(a) * r * 0.94)
    ctx.stroke()
  }
  const L = r * 0.72
  const wdt = r * 0.19
  const nx = x + Math.cos(ang) * L, ny = y + Math.sin(ang) * L
  const sx = x - Math.cos(ang) * L, sy = y - Math.sin(ang) * L
  const perp = ang + Math.PI / 2
  const pxc = Math.cos(perp) * wdt, pyc = Math.sin(perp) * wdt
  ctx.fillStyle = '#EF5350'
  ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(x + pxc, y + pyc); ctx.lineTo(x - pxc, y - pyc); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#42A5F5'
  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(x + pxc, y + pyc); ctx.lineTo(x - pxc, y - pyc); ctx.closePath(); ctx.fill()
  ctx.fillStyle = '#FF8A80'
  ctx.font = `bold ${Math.max(7, Math.round(r * 0.46))}px ${FONT}`
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText('N', x + Math.cos(ang) * (L + r * 0.24), y + Math.sin(ang) * (L + r * 0.24))
  ctx.fillStyle = '#B8860B'
  ctx.beginPath(); ctx.arc(x, y, r * 0.13, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/** 磁感线：以导线为圆心的同心圆 + 切向箭头（⊙ 逆时针 / ⊗ 顺时针） */
function drawField(ctx, cx, cy, Rd, sign, I, s) {
  if (sign === 0) return
  const rings = Math.max(2, Math.min(3, 1 + Math.round(I / 1.1)))
  const base = 0.30 + 0.24 * Math.min(1, I / BIG.I)
  for (let k = 0; k < rings; k++) {
    const rr0 = Rd * (0.58 + 0.20 * k)
    const op = (base - 0.06 * k).toFixed(2)
    ctx.save()
    ctx.strokeStyle = `rgba(167,139,250,${op})`
    ctx.lineWidth = 1.15 + 0.5 * Math.min(1, I / BIG.I)
    ctx.setLineDash([5 * s, 4 * s])
    ctx.beginPath(); ctx.arc(cx, cy, rr0, 0, Math.PI * 2); ctx.stroke()
    ctx.setLineDash([])
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4 + Math.PI / 8
      const px = cx + Math.cos(ang) * rr0, py = cy + Math.sin(ang) * rr0
      const tan = sign > 0 ? ang - Math.PI / 2 : ang + Math.PI / 2
      arrowAt(ctx, px, py, tan, '#A78BFA', 2.8 * s)
    }
    ctx.restore()
  }
}

/** 奥斯特实验板：板壳 + 导线截面 + 磁感线 + 上下两支磁针 + 南北参考 + 偏角标注 */
function drawBoard(ctx, LG, ui, s, nd, on) {
  const { bx, by, boardW, boardH, boardBot, leadL, leadR, yB } = LG
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const x0 = bx - boardW / 2, y0 = by - boardH / 2

  /* 两根引线：板底 → 下边导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = 2.0 * s + 0.6; ctx.lineCap = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.7)'; ctx.shadowBlur = 6 }
  ctx.beginPath()
  ctx.moveTo(leadL, boardBot - 2 * s); ctx.lineTo(leadL, yB)
  ctx.moveTo(leadR, boardBot - 2 * s); ctx.lineTo(leadR, yB)
  ctx.stroke()
  ctx.restore()
  /* 柱 1 / 柱 2 */
  for (const [px, nm] of [[leadL, '1'], [leadR, '2']]) {
    ctx.beginPath(); ctx.arc(px, boardBot - 3 * s, 3.0 * s, 0, Math.PI * 2)
    ctx.fillStyle = on ? '#FFD54F' : '#90A4AE'; ctx.fill()
    ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1 * s; ctx.stroke()
    txt(ctx, nm, px + 6 * s, boardBot - 3 * s, { color: '#90A4AE', fs: 7.6 * s, weight: 900 })
  }

  /* 板壳 */
  rr(ctx, x0, y0, boardW, boardH, 10 * s)
  const bgGrad = ctx.createLinearGradient(0, y0, 0, y0 + boardH)
  bgGrad.addColorStop(0, 'rgba(30,47,72,0.96)')
  bgGrad.addColorStop(1, 'rgba(15,26,44,0.96)')
  ctx.fillStyle = bgGrad; ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.42)'; ctx.lineWidth = 1.4 * s; ctx.stroke()

  const Rd = Math.min(boardW * 0.36, boardH * 0.38)
  const ndist = Rd * 0.64
  const cr = Math.min(19 * s, Rd * 0.36)

  /* 磁感线 */
  drawField(ctx, bx, by, Rd, ui.sign, ui.I, s)

  /* 南北参考（地磁北）：板右侧短箭头 */
  ctx.save()
  ctx.strokeStyle = 'rgba(207,216,220,0.75)'; ctx.lineWidth = 1.3 * s
  ctx.setLineDash([4 * s, 3 * s])
  ctx.beginPath(); ctx.moveTo(x0 + boardW - 16 * s, by + 22 * s); ctx.lineTo(x0 + boardW - 16 * s, by - 26 * s); ctx.stroke()
  ctx.setLineDash([])
  ctx.restore()
  arrowHead(ctx, x0 + boardW - 16 * s, by - 28 * s, 'u', '#CFD8DC', 3.4 * s)
  txt(ctx, '地磁北', x0 + boardW - 16 * s, by + 32 * s, { color: '#B0BEC5', fs: 7.0 * s, weight: 800, align: 'center' })
  txt(ctx, 'N', x0 + boardW - 16 * s, by - 36 * s, { color: '#ECEFF1', fs: 7.6 * s, weight: 900, align: 'center' })

  /* 上下两支磁针（上：与下反向偏 — 磁场是环形） */
  drawCompass(ctx, bx, by - ndist, cr, nd.t, { live: ui.sign !== 0 })
  drawCompass(ctx, bx, by + ndist, cr, nd.b, { live: ui.sign !== 0 })

  /* 偏角弧（下针，从"北"起算） */
  if (ui.sign !== 0) {
    const arcR = cr + 9 * s
    ctx.save()
    ctx.strokeStyle = 'rgba(255,213,79,0.9)'; ctx.lineWidth = 1.4 * s
    ctx.beginPath()
    const a0 = -Math.PI / 2
    const a1 = nd.b
    ctx.arc(bx, by + ndist, arcR, a0, a1, a1 < a0)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(207,216,220,0.55)'; ctx.lineWidth = 1 * s
    ctx.setLineDash([3 * s, 3 * s])
    ctx.beginPath(); ctx.moveTo(bx, by + ndist - arcR - 4 * s); ctx.lineTo(bx, by + ndist + cr + 3 * s); ctx.stroke()
    ctx.setLineDash([])
    ctx.restore()
    const lab = `θ = ${f1(ui.theta)}°`
    txt(ctx, lab, bx + (ui.sign > 0 ? 1 : -1) * (arcR + 36 * s), by + ndist + 2 * s,
      { color: '#FFD54F', fs: 8.4 * s, weight: 900, align: 'center' })
  }

  /* 中心导线截面 */
  drawCoin(ctx, bx, by, 9.5 * s, ui.sign)

  /* 板内标注 */
  txt(ctx, '奥斯特实验板', x0 + 10 * s, y0 + 12 * s, { color: '#CFD8DC', fs: 8.4 * s, weight: 900 })
  txt(ctx, '直导线垂直穿板面 · 磁针距导线 9 mm', x0 + 10 * s, y0 + 21 * s, { color: '#90A4AE', fs: 7.0 * s, weight: 700 })
  const dirTxt = ui.sign === 0 ? '未通电：磁针指南北'
    : ui.sign > 0 ? '⊙ 电流穿出板面 → 磁感线逆时针' : '⊗ 电流穿入板面 → 磁感线顺时针'
  txt(ctx, dirTxt, bx, y0 + boardH - 9 * s, { color: ui.sign === 0 ? '#78909C' : '#C4B5FD', fs: 7.4 * s, weight: 900, align: 'center' })
}

/* ① 认器材：高亮框（电池组 → 开关 → 电流表 → 滑变 → 奥斯特板） */
function hlBox(LG, i) {
  const { s, yT, yB, midY, xR, bxL, RW, yBoxBot, battX, swX, hBat, hSw, hMet, bx, by, boardW, boardH } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 40 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 50 * s] }
  if (i === 2) return { circ: [xR, midY, hMet + 9 * s] }
  if (i === 3) return { rect: [bxL - 10 * s, yT - 12 * s, RW + 20 * s, yBoxBot + 30 * s - (yT - 12 * s)] }
  return { rect: [bx - boardW / 2 - 8 * s, by - boardH / 2 - 8 * s, boardW + 16 * s, boardH + 16 * s] }
}

/* ==================== 舞台（步 ①~③）：电路回路 + 奥斯特板 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx, nd) {
  const { s, loopW, cx, xL, xR, yT, yB, midY, bxR, jog, hMet, hBat, hSw, battX, swX } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const ax = LG.pMin + ui.r * (LG.pMax - LG.pMin)
  const dirSign = ui.rev ? -1 : 1

  /* 导线：下边（电池 → 板左引线 / 板右引线 → 开关）、右边（电流表）、上边（滑变）、左边 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(LG.leadL, yB)
  ctx.moveTo(LG.leadR, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xR, yB); ctx.lineTo(xR, midY + hMet)
  ctx.moveTo(xR, midY - hMet); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(bxR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, LG.yBox); ctx.lineTo(LG.bxL, LG.yBox)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电流方向箭头（红）：方向随「换向」整圈反向 */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    const R_ = dirSign > 0 ? 'r' : 'l'
    const Rv = dirSign > 0 ? 'u' : 'd'
    const T_ = dirSign > 0 ? 'l' : 'r'
    const Lv = dirSign > 0 ? 'd' : 'u'
    arrowHead(ctx, (battX + hBat + LG.leadL) / 2, yB + 9, R_, ac, sz)
    arrowHead(ctx, (LG.leadR + swX - hSw) / 2, yB + 9, R_, ac, sz)
    arrowHead(ctx, xR + 9, (midY + hMet + yB) / 2, Rv, ac, sz)
    arrowHead(ctx, xR + 9, (yT + midY - hMet) / 2, Rv, ac, sz)
    arrowHead(ctx, (bxR + xR) / 2, yT - 9, T_, ac, sz)
    arrowHead(ctx, (xL + jog) / 2, yT - 9, T_, ac, sz)
    arrowHead(ctx, xL - 9, (yT + yB) / 2, Lv, ac, sz)
  }

  /* 流动点：红 = 电流，黄 = 自由电子（反向） */
  if (on) {
    const pts = pathPoints(LG, ax)
    dotsAlong(ctx, pts, { gap: 23, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95, rev: dirSign < 0 })
    dotsAlong(ctx, pts, { gap: 29, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: dirSign > 0 })
  }

  /* 电流表（右竖边，串联；本课接 3 A 档）：标注带底牌，压在导线上也不糊 */
  symMeter(ctx, xR, midY, { kind: 'A', scale: s, ink: on ? '#7DD3FC' : '#90A4AE', fill: '#0E1A2E' })
  const badge = (text, by2, fs0, color, font) => {
    ctx.save()
    ctx.font = `900 ${fs0}px ${font || FONT}`
    const tw = ctx.measureText(text).width
    const pw = tw + 8
    ctx.restore()
    rr(ctx, xR - pw / 2, by2 - fs0 * 0.82, pw, fs0 * 1.6, 3)
    ctx.fillStyle = 'rgba(8,18,32,0.92)'; ctx.fill()
    ctx.strokeStyle = hexA(color, 0.35); ctx.lineWidth = 0.7; ctx.stroke()
    txt(ctx, text, xR, by2, { color, fs: fs0, weight: 900, align: 'center', font: font || FONT })
  }
  badge(`电流表 ${AMM_FS3} A 档`, midY - hMet - 11 * s, 7.0 * s, '#90A4AE')
  badge(`I = ${f2(ui.I)} A`, midY + hMet + 14 * s, 9.2 * s, on ? '#7DD3FC' : '#607D8B', MONO)

  /* 奥斯特实验板（回路中央） */
  drawBoard(ctx, LG, ui, s, nd, on)

  /* 电池组 + 开关（底边） */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink, flip: ui.rev })
  txt(ctx, `电池组 ${f2(E)} V`, battX, yB + 16 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 ${f2(E)} V`, 7.6 * s, loopW * 0.24), weight: 800, align: 'center' })
  txt(ctx, ui.rev ? '（已对调两极：电流反向）' : '（点电池可对调两极）', battX, yB + 27 * s, { color: ui.rev ? '#FFB74D' : '#78909C', fs: 6.8 * s, weight: 700, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 16 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  /* 滑动变阻器（上边）：读数与滑片位置合成一行放在盒上方 */
  drawStageRheo(ctx, LG, ui, 1, clock)
  const rTxt = `滑片${ui.r >= 0.985 ? '在最右端 B' : ui.r <= 0.015 ? '在最左端 A' : `距 A 端 ${Math.round(ui.r * 100)}%`} · 接入 Rr = ${f1(ui.Rr)} Ω`
  txt(ctx, rTxt, cx, LG.yT - 24 * s, { color: on ? '#FFD54F' : '#B0BEC5', fs: fitFs(ctx, rTxt, 9.2 * s, loopW * 0.9), weight: 900, align: 'center' })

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

/* ==================== 舞台 ④：数据与结论 ==================== */
function drawSummary(ctx, G, t) {
  const x0 = G.x0 + 4
  const W = G.stageW - 8
  const availTop = G.stageTop + 6
  const availH = G.stageBot - G.stageTop - 12
  const hA = 112, hB = 84, hC = 74, hWarn = 54, hBan = 38, gap = 10
  const total = hA + hB + hC + hWarn + hBan + 4 * gap
  let y = availTop + Math.max(0, (availH - total) / 2)
  const green = '#81C784', blue = '#64B5F6', gold = '#FFD54F', red = '#FF8A80', orange = '#FFB74D'
  const aOn = t >= TL3.A, bOn = t >= TL3.B, cOn = t >= TL3.C, wOn = t >= TL3.WARN, conOn = t >= TL3.CONC

  const block = (h, onB, col, badge) => {
    rr(ctx, x0, y, W, h, 10)
    ctx.fillStyle = onB ? hexA(col, 0.10) : 'rgba(255,255,255,0.03)'; ctx.fill()
    ctx.strokeStyle = onB ? hexA(col, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
    const bw = 62
    rr(ctx, x0 + 10, y + 7, bw, 17, 8.5)
    ctx.fillStyle = onB ? hexA(col, 0.22) : 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = onB ? hexA(col, 0.8) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, badge, x0 + 10 + bw / 2, y + 16, { color: onB ? col : '#607D8B', fs: 8.2, weight: 900, align: 'center' })
  }

  /* A：数据表（同一点三个电流） */
  block(hA, aOn, green, '数据表')
  if (aOn) {
    const head = '同一点（磁针距导线 9 mm），只改电流'
    txt(ctx, head, x0 + 82, y + 16, { color: '#ECEFF1', fs: fitFs(ctx, head, 8.8, W - 92), weight: 900 })
    const cR = x0 + W * 0.42, cI = x0 + W * 0.56, cB = x0 + W * 0.70, cT = x0 + W * 0.86
    txt(ctx, 'Rr / Ω', cR, y + 36, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
    txt(ctx, 'I / A', cI, y + 36, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
    txt(ctx, 'B / μT', cB, y + 36, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
    txt(ctx, 'θ / °', cT, y + 36, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
    const rows = [
      ['1', SMALL], ['2', MIDPT], ['3', BIG],
    ]
    rows.forEach(([nm, p], i) => {
      const yy = y + 55 + i * 16
      txt(ctx, nm, x0 + 24, yy, { color: '#CFD8DC', fs: 8.8, weight: 800 })
      txt(ctx, f0(p.Rr), cR, yy, { color: '#A5D6A7', fs: 9.0, weight: 900, align: 'center', font: MONO })
      txt(ctx, f2(p.I), cI, yy, { color: '#7DD3FC', fs: 9.0, weight: 900, align: 'center', font: MONO })
      txt(ctx, f1(p.B * 1e6), cB, yy, { color: '#C4B5FD', fs: 9.0, weight: 900, align: 'center', font: MONO })
      txt(ctx, f1(p.theta), cT, yy, { color: i === 2 ? '#FFB74D' : '#FFE082', fs: 9.0, weight: 900, align: 'center', font: MONO })
    })
    const foot = `I 增到 ${f2(BIG.I / SMALL.I)} 倍 → B 也增到 ${f1(BIG.I / SMALL.I)} 倍 ⇒ 同一点 B ∝ I`
    txt(ctx, foot, x0 + 14, y + 103, { color: gold, fs: fitFs(ctx, foot, 8.4, W - 28), weight: 900 })
  } else {
    txt(ctx, '把每次的 Rr、I、B 和磁针偏角 θ 记入表格', x0 + 82, y + 40, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hA + gap

  /* B：磁场方向（安培定则） */
  block(hB, bOn, blue, '方向')
  if (bOn) {
    const l1 = '⊙ 电流穿出板面 → 磁感线逆时针；⊗ 电流穿入板面 → 磁感线顺时针'
    const l2 = '右手握导线，拇指指电流方向，四指弯曲方向 = 磁感线环绕方向 = 磁针 N 极指向'
    const l3 = '换向（对调电源两极）→ 磁针向相反方向偏'
    txt(ctx, l1, x0 + 14, y + 38, { color: '#C4B5FD', fs: fitFs(ctx, l1, 8.6, W - 28), weight: 900 })
    txt(ctx, l2, x0 + 14, y + 58, { color: '#CFD8DC', fs: fitFs(ctx, l2, 8.2, W - 28), weight: 700 })
    txt(ctx, l3, x0 + 14, y + 74, { color: '#FFE082', fs: fitFs(ctx, l3, 8.0, W - 28), weight: 700 })
  } else {
    txt(ctx, '磁针往哪边偏？电流反向时它又会怎样？', x0 + 82, y + 40, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hB + gap

  /* C：磁场强弱 */
  block(hC, cOn, orange, '强弱')
  if (cOn) {
    const l1 = `同一点：B ∝ I（${f2(SMALL.I)} A → ${f1(B_uT(SMALL.I))} μT；${f2(BIG.I)} A → ${f1(B_uT(BIG.I))} μT）`
    const l2 = '离导线越远，同心圆越大越稀 ⇒ B ∝ 1/r（B = μ0I/2πr）'
    txt(ctx, l1, x0 + 14, y + 36, { color: '#FFE0B2', fs: fitFs(ctx, l1, 8.6, W - 28), weight: 800 })
    txt(ctx, l2, x0 + 14, y + 58, { color: '#CFD8DC', fs: fitFs(ctx, l2, 8.2, W - 28), weight: 700 })
  } else {
    txt(ctx, '想一想：电流变大、磁针离得更远，偏角会怎么变？', x0 + 82, y + 38, { color: '#607D8B', fs: 8.6, weight: 700 })
  }
  y += hC + gap

  /* 易错 */
  rr(ctx, x0, y, W, hWarn, 10)
  ctx.fillStyle = wOn ? hexA(red, 0.12) : 'rgba(255,255,255,0.03)'; ctx.fill()
  ctx.strokeStyle = wOn ? hexA(red, 0.55) : 'rgba(255,255,255,0.10)'; ctx.lineWidth = 1; ctx.stroke()
  if (wOn) {
    const l1 = '易错 1：偏角与电流成正比 ✗ —— tanθ ∝ I，θ 本身不是（9 倍电流只 5 倍角度）'
    const l2 = '易错 2：导线不南北放（地磁掩盖）；电流表接 0.6 A 档；把直导线磁场说有 N/S 极'
    txt(ctx, l1, x0 + 12, y + 20, { color: '#FFB74D', fs: fitFs(ctx, l1, 8.6, W - 24), weight: 900 })
    txt(ctx, l2, x0 + 12, y + 40, { color: red, fs: fitFs(ctx, l2, 8.0, W - 24), weight: 800 })
  } else {
    txt(ctx, '易错辨析：偏角和电流成正比吗？直导线磁场有 N/S 极吗？', x0 + 12, y + 28, { color: '#607D8B', fs: 8.4, weight: 700 })
  }
  y += hWarn + gap

  /* 横幅 */
  const ban = '通电导线周围有磁场 ｜ 方向由电流方向定（安培定则）｜ 强弱 B ∝ I、B ∝ 1/r'
  rr(ctx, x0, y, W, hBan, 10)
  ctx.fillStyle = conOn ? hexA('#66BB6A', 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
  ctx.strokeStyle = conOn ? hexA('#66BB6A', 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, ban, x0 + W / 2, y + hBan / 2 + 1, { color: conOn ? green : '#607D8B', fs: fitFs(ctx, ban, 9.0, W - 16), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', purple = '#C4B5FD', grey = '#78909C'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['实验方法', '转换法', gold], ['导线方向', '南北', blue], ['电流表', '3 A 档', purple]],
      status: k >= 5 ? '✓ 5 件器材认全：导线南北放、磁针指南北、滑片在保护位' : `○ 认识器材与接法（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1 || step === 2) {
    let status
    if (!ui.on) status = step === 1 ? '○ 断开：磁针已指回南北（无磁场）' : '○ 已断电对调电源两极 · 即将重新闭合'
    else if (step === 1) status = t >= TL1.TH ? `● 磁针偏开 ${f1(ui.theta)}°：通电导线周围有磁场` : '● 刚合闸：看磁针往哪边偏'
    else status = ui.rev ? `● 换向后：磁针反向偏 ${f1(ui.theta)}°（I = ${f2(ui.I)} A）` : `● 通路：I = ${f2(ui.I)} A、θ = ${f1(ui.theta)}°`
    return {
      tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['磁针偏角 θ', `${f1(ui.theta)}°`, ui.on ? gold : grey], ['磁场 B', `${f1(B_uT(ui.I))} μT`, ui.on ? purple : grey]],
      status,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  return {
    tiles: [['小电流 θ', t >= TL3.A ? `${f1(SMALL.theta)}°` : '—', t >= TL3.A ? green_: '#78909C'], ['大电流 θ', t >= TL3.A ? `${f1(BIG.theta)}°` : '—', t >= TL3.A ? gold : '#78909C'], ['磁场比', t >= TL3.A ? `${f1(BIG.I / SMALL.I)}×` : '—', t >= TL3.A ? purple : '#78909C']],
    status: t >= TL3.CONC ? '通电导线周围有磁场：方向由电流定，强弱看 I 和 r' : '正在处理数据……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}
const green_ = '#81C784'

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电流的磁效应（奥斯特实验）', x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, '电流的磁效应（奥斯特实验）', 11.0, w - 78), weight: 900 })
  const sub = [
    '认识器材与接法：导线南北放 · 磁针先指南北',
    '通电看磁针偏转（磁场确实存在）',
    '加大电流看偏角 · 换向看反向',
    '数据与结论：安培定则 · B ∝ I、B ∝ 1/r',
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
  txt(ctx, d.status, x + w / 2, y + 93.5, { color: d.col, fs: fitFs(ctx, d.status, 7.6, w - 36), weight: 900, align: 'center' })
  return y + h + 6
}

function formulaLines(step, ui) {
  if (step === 0) {
    return [
      { t: '回路：电池组 → 开关 → 电流表（3 A 档）→ 滑变 → 奥斯特板', col: '#CFD8DC' },
      { t: '转换法：磁场看不见，用小磁针的指向显示 B 的方向', col: '#FFD54F' },
      { t: '导线沿南北方向放：先让磁针指南北，再通电看偏转', col: '#7DD3FC' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '断开开关：I = 0、B = 0', col: '#CFD8DC' },
        { t: '磁感线消失，磁针指回南北 —— 磁场随电流一起消失', col: '#7DD3FC' },
        { t: '这就是「电生磁」最直接的证据', col: '#FFD54F' },
      ]
    }
    return [
      { t: `I = E/(Rr + ${f2(PTS.fixed)}) = ${f2(ui.I)} A`, col: '#A5D6A7', big: true },
      { t: `B = μ0I/2πr = ${f1(B_uT(ui.I))} μT（r = 9 mm）`, col: '#C4B5FD', mono: true },
      { t: `θ = arctan(B/B地) = ${f1(ui.theta)}°（B地 = 30 μT）`, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 2) {
    if (!ui.on) {
      return [
        { t: '先断开开关，再把电池两极对调（换向）', col: '#CFD8DC' },
        { t: '换向后磁感线由逆时针变顺时针', col: '#C4B5FD' },
        { t: '磁针会向相反方向偏 —— 方向由电流方向决定', col: '#FFD54F' },
      ]
    }
    return [
      { t: `Rr = ${f1(ui.Rr)} Ω → I = ${f2(ui.I)} A`, col: '#A5D6A7', big: true },
      { t: `B = ${f1(B_uT(ui.I))} μT → θ = ${f1(ui.theta)}°（${ui.rev ? '偏西' : '偏东'}）`, col: '#C4B5FD', mono: true },
      { t: `安培定则：${ui.rev ? '⊗ 穿入 → 顺时针' : '⊙ 穿出 → 逆时针'}`, col: '#FFD54F' },
    ]
  }
  return [
    { t: `① 同一点：B ∝ I（${f1(B_uT(SMALL.I))} → ${f1(B_uT(BIG.I))} μT）`, col: '#A5D6A7' },
    { t: '② 方向：⊙ 逆时针、⊗ 顺时针（安培定则）', col: '#C4B5FD' },
    { t: '③ B ∝ 1/r：磁感线越远越稀', col: '#FFD54F' },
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
  txt(ctx, '本实验的四个要点', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const items = [
    ['转换法', '磁针显示 B 方向', '#FFD54F', step === 0 || step === 1],
    ['南北放置', '先归零地磁', '#81C784', step === 0 || step === 3],
    ['安培定则', '拇指引电流', '#64B5F6', step === 2 || step === 3],
    ['同心圆', '无 N/S 极', '#C4B5FD', step === 1 || step === 3],
  ]
  const bw = (w - 22 - 8) / 2
  items.forEach(([name, sub, col, active], i) => {
    const bx = x + 11 + (i % 2) * (bw + 8)
    const by = y + 23 + Math.floor(i / 2) * 28
    rr(ctx, bx, by, bw, 24, 7)
    ctx.fillStyle = active ? hexA(col, 0.2) : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = active ? hexA(col, 0.9) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = active ? 1.4 : 0.9; ctx.stroke()
    txt(ctx, name, bx + bw / 2, by + 10, { color: active ? col : '#78909C', fs: fitFs(ctx, name, 8.2, bw - 8), weight: 900, align: 'center' })
    txt(ctx, sub, bx + bw / 2, by + 19, { color: active ? '#ECEFF1' : '#607D8B', fs: fitFs(ctx, sub, 6.9, bw - 8), weight: 700, align: 'center' })
  })
  return y + h + 6
}

/** 记录表：步② 揭示第 1 行；步③ 逐点揭示第 2、3 行 */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 118
  darkPanel(ctx, x, y, w, h)
  const r1 = step === 1 ? t >= TL1.TH : true
  const r2 = step === 1 ? false : t >= TL2.P1
  const r3 = step === 1 ? false : t >= TL2.P2
  const title = `记录表：磁针距导线 9 mm，只改电流`
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })

  const cN = x + 28, cR = x + 78, cI = x + 134, cB = x + 190, cT = x + 250
  txt(ctx, '次', cN, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'Rr / Ω', cR, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'B / μT', cB, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'θ / °', cT, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  const live = ui.manual && ui.on
  const rows = [
    { nm: '1', p: SMALL, on: r1 || live },
    { nm: '2', p: MIDPT, on: r2 || live },
    { nm: '3', p: BIG, on: r3 || live },
  ]
  rows.forEach((row, i) => {
    const yy = y + 55 + i * 16
    const use = live && i === 0
    if (row.on) {
      rr(ctx, x + 11, yy - 9.4, w - 22, 13, 4)
      ctx.fillStyle = use ? 'rgba(129,199,132,0.12)' : 'rgba(255,213,79,0.07)'
      ctx.fill()
    }
    const I = use ? ui.I : row.p.I
    const Bv = use ? B_uT(ui.I) : row.p.B * 1e6
    const th = use ? ui.theta : row.p.theta
    const Rr = use ? ui.Rr : row.p.Rr
    txt(ctx, use ? '手' : row.nm, cN, yy, { color: row.on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center' })
    txt(ctx, row.on ? f1(Rr) : '—', cR, yy, { color: row.on ? '#A5D6A7' : '#546E7A', fs: 8.8, weight: 900, align: 'center', font: MONO })
    txt(ctx, row.on ? f2(I) : '—', cI, yy, { color: row.on ? '#7DD3FC' : '#546E7A', fs: 8.8, weight: 900, align: 'center', font: MONO })
    txt(ctx, row.on ? f1(Bv) : '—', cB, yy, { color: row.on ? '#C4B5FD' : '#546E7A', fs: 8.8, weight: 900, align: 'center', font: MONO })
    txt(ctx, row.on ? f1(th) : '—', cT, yy, { color: row.on ? '#FFE082' : '#546E7A', fs: 8.8, weight: 900, align: 'center', font: MONO })
  })
  const foot = step === 1
    ? (r1 ? `B 只有 ${f1(B_uT(SMALL.I))} μT（地磁 30 μT）⇒ 偏角不大` : '闭合开关后读出 I、B 与偏角，记入本表')
    : (r3 ? `I ×${f2(BIG.I / SMALL.I)} → B ×${f1(BIG.I / SMALL.I)}；θ 只 ×${f1(BIG.theta / SMALL.theta)}` : '继续把滑片左移，逐点记录')
  txt(ctx, foot, x + w / 2, y + 101, { color: r1 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 8.0, w - 22), weight: 900, align: 'center' })
  const hint2 = 'B = μ0I/2πr，θ = arctan(B/B地)：θ 不与 I 成正比'
  txt(ctx, hint2, x + w / 2, y + 112, { color: '#C4B5FD', fs: fitFs(ctx, hint2, 7.4, w - 22), weight: 700, align: 'center' })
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
  if (step === 1 || step === 2) {
    y = tableCard(ctx, G, step, t, ui, y)
  } else if (step === 0) {
    y = linesCard(ctx, G.panelX, y, G.PW, '关键接法', [
      { t: '导线南北方向放，磁针先指北；通电后偏转才是磁场的作用', col: '#7DD3FC' },
      { t: '电流表接 3 A 柱：本课电流 0.30 ~ 2.65 A', col: '#FFD54F' },
    ])
  } else {
    y = linesCard(ctx, G.panelX, y, G.PW, '本实验的关键数据', [
      { t: `θ：${f1(SMALL.theta)}° / ${f1(MIDPT.theta)}° / ${f1(BIG.theta)}°（I ${f2(SMALL.I)} / ${f2(MIDPT.I)} / ${f2(BIG.I)} A）`, col: '#FFE082' },
      { t: `B：${f1(B_uT(SMALL.I))} / ${f1(B_uT(MIDPT.I))} / ${f1(B_uT(BIG.I))} μT ⇒ B ∝ I`, col: '#C4B5FD' },
    ])
  }
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['奥斯特实验：通电导线周围有磁场 · 磁针显示方向 · 导线要南北放', '#66BB6A', true] : ['观察：5 件器材怎么串？磁针为什么先指南北？', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['开关断开：I = 0、B = 0，磁针已回南北', '#90A4AE', true]
    else if (t >= TL1.TH) rt = [`磁针偏开 ${f1(ui.theta)}° ⇒ 通电导线周围存在磁场（B = ${f1(B_uT(ui.I))} μT）`, '#66BB6A', true]
    else rt = ['观察：合闸瞬间磁针有什么变化？', '#FFD54F', false]
  } else if (step === 2) {
    if (!ui.on) rt = ['断电换向中：磁针正在回南北', '#90A4AE', true]
    else if (ui.manual) rt = [`手动：Rr = ${f1(ui.Rr)} Ω · I = ${f2(ui.I)} A · θ = ${f1(ui.theta)}°`, '#66BB6A', true]
    else if (t >= TL2.CONC) rt = [`I ×${f2(BIG.I / SMALL.I)} ⇒ θ ${f1(SMALL.theta)}° → ${f1(BIG.theta)}°；换向 ⇒ 反向偏`, '#66BB6A', true]
    else rt = [`观察：Rr = ${f1(ui.Rr)} Ω、I = ${f2(ui.I)} A 时磁针偏多少？`, '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? ['方向：安培定则（⊙ 逆时针 / ⊗ 顺时针）｜ 强弱：B ∝ I、B ∝ 1/r', '#66BB6A', true] : ['处理数据：比电流 → 看方向 → 得结论', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 5 ? '导线南北放 · 磁针先指南北' : '按顺序认识 5 件器材与接法', '#90A4AE'],
    ]
  }
  if (step === 1 || step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`Rr = ${f1(ui.Rr)} Ω`, '#FFD54F'])
    if (ui.on) {
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`θ = ${f1(ui.theta)}°`, '#FFE082'])
      out.push([`B = ${f1(B_uT(ui.I))} μT`, '#C4B5FD'])
      if (ui.rev) out.push(['⊗ 已换向', '#FFB74D'])
    } else {
      out.push([posLabel(ui.r), '#90A4AE'])
    }
    return out
  }
  return []
}

/* ==================== 主绘制 ==================== */
const ND0 = { t: -Math.PI / 2, b: -Math.PI / 2 }

function drawScene(ctx, L, step, t, ui, clock, flow, nd) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], chipsOf(step, ui))

  /* 底部旁白字幕 */
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci].replace(/\*\*/g, '')}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.0, capMaxW), weight: 700 })

  if (step === 3) {
    drawSummary(ctx, G, t)
  } else {
    const LG = loopGeom(G)
    topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
    const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
    drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx, nd)
    const legY = Math.min(LG.yB + 44 * LG.s, G.stageBot - 2)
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
    { bright: 0.55, frac: 0.35, I: 0, sign: 0, bmag: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function OstersExperimentScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0,
    sw: null, r: null, rev: null, wireColor: '#F44336',
    nd: { t: ND0.t, b: ND0.b },
  })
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
      if (ui.on) s.flow += dt * (20 + 30 * (ui.I / BIG.I))
      /* 磁针：指数趋近目标角（上针与下针反向偏 —— 磁场是环形的） */
      const kf = 1 - Math.exp(-7 * dt)
      const tgtT = ui.sign === 0 ? -Math.PI / 2 : -Math.PI / 2 - ui.sign * rad(ui.theta)
      const tgtB = ui.sign === 0 ? -Math.PI / 2 : -Math.PI / 2 + ui.sign * rad(ui.theta)
      s.nd.t += (tgtT - s.nd.t) * kf
      s.nd.b += (tgtB - s.nd.b) * kf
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
          drawScene(ctx, L, s.step, s.t, ui, s.clock, s.flow, s.nd)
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${s.rev === null ? 'a' : s.rev ? 1 : 0}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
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
    s.rev = null
    s.nd.t = -Math.PI / 2
    s.nd.b = -Math.PI / 2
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
      cur.rev = null
      dragRef.current = false
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 画布点击：开关 → 通断；电池 → 换向；滑变 → 拖动改 r（▶ 演示 / 切步 恢复自动） */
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
    if (Math.abs(dx - LG.battX) <= LG.hBat + 10 * sc && Math.abs(dy - LG.yB) <= 26 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.rev = !st.rev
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
      ['实验方法', '转换法', GOLD_D, '方法'],
      ['导线方向', '南北放', '#1565C0', '南北'],
      ['电流表', '3 A 档', '#6A1B9A', '3 A'],
    ]
  } else if (step === 1 || step === 2) {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['磁针偏角 θ', `${f1(ui.theta)}°`, ui.on ? GOLD_D : '#78909C', 'θ'],
      ['磁场 B', `${f1(B_uT(ui.I))} μT`, ui.on ? '#6A1B9A' : '#78909C', 'B'],
    ]
  } else {
    liveItems = [
      ['小电流 θ', `${f1(SMALL.theta)}°`, '#2E7D32', '小 I'],
      ['大电流 θ', `${f1(BIG.theta)}°`, GOLD_D, '大 I'],
      ['磁场比', `${f1(BIG.I / SMALL.I)}×`, '#6A1B9A', '倍'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电流的磁效应（奥斯特实验）'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物）。按「Tab2 开工体检」6 条：
       器材栏正名（小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计 / 奥斯特实验板）+ hint 落到本课操作 */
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
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。把「电池组 → 开关 → 电流表 → 滑变 → 奥斯特板」串成一个回路：奥斯特板两柱（柱 1、柱 2）就是板上那段直导线；电流表接 3A 柱（本课电流可达 2 A 以上，0.6A 柱会打表），滑变「一上一下」接入，闭合开关前把滑片移到阻值最大处。轻点开关通断：通电后板上的小磁针立刻偏转，双击奥斯特板可看电流与磁针状态；点滑片改电流，电流越大磁针偏得越多。点电池两极可对调（换向）：磁针会向相反方向偏，磁感线由逆时针变顺时针（安培定则）。注意：直导线只有 0.02 Ω，必须串滑变限流，滑片不要推到最左端；通电时间要短，导线会发热；实验前把导线沿南北方向放，否则地磁会把偏转掩盖掉。"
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
              // 本专题专用：通电直导线 + 4 支小磁针（1:1 奥斯特实验板）
              { type: 'ostersBoard', name: '奥斯特实验板', icon: thumb('ostersBoard') },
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
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '电流的磁效应' : '⚡ 电流的磁效应 · 奥斯特实验'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '转换法看磁针 · 安培定则' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 演示实验</span>}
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
              <div style={styles.manualHint}>手动模式：已点击开关 / 电池换向 / 拖动滑片（点「▶ 演示」或切换步骤恢复自动演示）</div>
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

          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            {!compact && (
  <button
                type="button"
                data-act="primary"
                style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...((running && !paused) ? styles.busy : null) }}
               
                onClick={primaryFn}
              >
                {primaryLabel}
              </button>
            )}
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 BulbPowerScene / JouleLawScene 同一套） */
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