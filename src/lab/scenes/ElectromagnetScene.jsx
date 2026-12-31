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

/**
 * ElectromagnetScene — 探究电磁铁的磁性强弱（电学第 10 项）
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 认器材与接法：电池组 → 开关 → 电流表（3 A 档）→ 滑动变阻器 → 电磁铁，串联
 *     ② 通电：线圈磁化铁芯，吸起大头针 ⇒ 通电有磁性；断电立刻失磁（可控）
 *     ③ 三个变量（控制变量法）：改电流 / 改匝数（5~20）/ 抽掉铁芯
 *     ④ 换向看磁极 + 数据表 + 结论：磁性 ∝ N·I·μ
 *   磁性大小用「吸起大头针的枚数」表达（转换法），枚数为整数且随三个变量单调。
 *
 *   全部数值由 CFG 派生（EM_R_PER_TURN / EM_CORE_MU / EM_PIN_K / EM_PIN_MAX / VS / RHEO_MAX / AMM_R），
 *   与 Tab2 的 BuilderSVG 引擎同一口径，两处不自相矛盾。
 *
 *   Tab2 🔧 自己动手：共享 BuilderSVG 自由搭建台（1:1 实物），按「Tab2 开工体检」只做正名与 hint。
 */

/* ==================== 口径（全部取 CFG，不自造） ==================== */
const E = CFG.VS.V                     // 3.0 V
const rIn = CFG.VS.r                   // 0.1 Ω
const RMAX = CFG.RHEO_MAX              // 10 Ω（滑变铭牌 10 Ω 2 A）
const AMM_R = CFG.AMM_R                // 0.01 Ω
const AMM_FS = CFG.AMM_FS              // 0.6 A（0.6 A 柱，本课不够用）
const AMM_FS3 = 3                      // 3 A 柱
const R_MIN = 2                        // 本课滑变有效下限（Rr = 0 时 N = 5 会到 4.2 A，超 3 A 量程）
const RPT = CFG.EM_R_PER_TURN          // 0.12 Ω / 匝
const MU_CORE = CFG.EM_CORE_MU         // 无铁芯时磁性倍率 0.25
const PIN_K = CFG.EM_PIN_K             // 1.8 N·A ≈ 能吸住 1 枚大头针
const PIN_MAX = CFG.EM_PIN_MAX         // 本实验只备 4 枚大头针
const TURNS_MIN = 5
const TURNS_MAX = 20
const TURNS_DEF = 10

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const f0 = (v) => v.toFixed(0)
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)

const coilR = (n) => RPT * n
const iOf = (Rr, n) => E / (coilR(n) + Rr + AMM_R + rIn)
const strengthOf = (I, n, core) => n * Math.abs(I) * (core ? 1 : MU_CORE)
const pinsOf = (S) => Math.min(PIN_MAX, Math.max(0, Math.floor(S / PIN_K)))
const rOf = (Rr) => clamp01((Rr - R_MIN) / (RMAX - R_MIN))
const RrOf = (r) => R_MIN + clamp01(r) * (RMAX - R_MIN)

/** 演示点：全部由 iOf/strengthOf/pinsOf 派生，不写死读数 */
function ptOf(Rr, turns, core) {
  const I = iOf(Rr, turns)
  const S = strengthOf(I, turns, core)
  return { Rr, turns, core, I, S, pins: pinsOf(S) }
}
const P_LO = ptOf(RMAX, TURNS_DEF, true)     // ② 保护位：1 枚
const P_CUR = ptOf(R_MIN, TURNS_DEF, true)   // ③ 改电流到最大：4 枚
const P_TN = ptOf(8, TURNS_MAX, true)        // ③ 改匝数到 20（滑片在 8 Ω）：3 枚
const P_NO = ptOf(R_MIN, TURNS_MAX, false)   // ③ 抽掉铁芯：1 枚
/* ③ 匝数四档（滑片固定在 8 Ω，保证不封顶，四档各不相同） */
const TN_SEQ = [TURNS_MIN, 10, 15, TURNS_MAX].map((n) => ptOf(8, n, true))

function posLabel(r) {
  if (r >= 0.985) return `滑片在最右端 B（接入 ${f0(RMAX)} Ω，保护位）`
  if (r <= 0.015) return `滑片在最左端 A（接入 ${f0(R_MIN)} Ω，不能再小）`
  return `滑片位置：距 A 端 ${Math.round(r * 100)}%`
}
const sliderText = (r, Rr) => `${posLabel(r)} · Rr = ${f1(Rr)} Ω`

/* ==================== 时间轴 ==================== */
const DUR = [9.0, 9.2, 13.0, 9.6]
const TL0 = { P: [0.7, 2.1, 3.5, 4.9, 6.3], SUM: 7.6 }
const TL1 = { CLOSE: 1.0, CLOSE1: 1.16, TH: 2.4, DONE: 3.4, OFF: 5.0, OFF1: 5.16, CONC: 6.8 }
const TL2 = {
  M1: [0.5, 2.0],          // 滑片 10 Ω → 2 Ω（N = 10）：1 → 2 → 3 → 4 枚
  R2: 2.7,                 // 记录行 2
  BACK: [2.9, 3.5],        // 滑片回 8 Ω
  TN: [3.9, 4.5, 5.1, 5.7], // 匝数 5 → 10 → 15 → 20（0 → 1 → 2 → 3 枚）
  R3: 6.3,                 // 记录行 3
  M3: [6.7, 7.3],          // 滑片回 2 Ω + 20 匝
  CORE: 7.9,               // 抽掉铁芯：4 → 1 枚
  CONC: 11.2,
}
const TL3 = { REV: 1.4, B: 3.2, C: 4.8, WARN: 6.4, CONC: 7.6 }

const TOP_TITLE = [
  '① 认识器材与接法：电池组 → 开关 → 电流表（3 A 档）→ 滑动变阻器 → 电磁铁，串联',
  `② 通电：线圈磁化铁芯，吸起 ${P_LO.pins} 枚大头针 ⇒ 通电有磁性；断电立刻失磁`,
  `③ 三个变量：改电流 1→${P_CUR.pins} 枚、改匝数 0→${P_TN.pins} 枚、抽铁芯 ${P_CUR.pins}→${P_NO.pins} 枚`,
  '④ 换向：磁极 N/S 互换（枚数不变）+ 结论：磁性 ∝ N·I·μ',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 通电吸针' },
  { short: '③ 三个变量' },
  { short: '④ 换向·结论' },
]
const CHIPS = [
  [`电池组 ${f2(E)} V`, `滑变 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω`, `电流表 ${AMM_FS3} A 档`, `电磁铁 ${TURNS_MIN}~${TURNS_MAX} 匝`, '大头针 4 枚'],
  [`I = ${f2(P_LO.I)} A`, `N = ${P_LO.turns} 匝`, '有铁芯', `吸 ${P_LO.pins} 枚`],
  [`电流 1→${P_CUR.pins} 枚`, `匝数 0→${P_TN.pins} 枚`, `抽芯 ${P_CUR.pins}→${P_NO.pins} 枚`, '转换法'],
  ['磁性 ∝ N·I·μ', '通断可控磁', '换向换极', '枚数取整'],
]
const EL_NAMES = ['电池组', '开关', '电流表（3 A 档）', '滑动变阻器', '电磁铁']

/** 顶部数据条：②③ 随实时状态变（断电必须立刻显示 0，不留静态读数） */
function chipsOf(step, ui) {
  if (step === 1) {
    return [
      ui.on ? `I = ${f2(ui.I)} A` : '开关断开',
      `N = ${ui.turns} 匝`,
      ui.core ? '有铁芯' : '无铁芯（抽出）',
      ui.on ? `吸 ${ui.pins} 枚大头针` : '吸 0 枚（失磁）',
    ]
  }
  if (step === 2) {
    return [
      `Rr = ${f1(ui.Rr)} Ω`,
      `N = ${ui.turns} 匝`,
      ui.core ? '有铁芯' : '⚠ 铁芯抽出',
      ui.on ? `吸 ${ui.pins} 枚` : '已断电',
    ]
  }
  return CHIPS[step]
}

const STEP_CANVAS = [
  [
    '回路：电池组 → 开关 → 电流表（3 A 档）→ 滑动变阻器 → 电磁铁（线圈 + 软铁芯）',
    '电磁铁 = **线圈 + 铁芯**：通电后线圈产生磁场，铁芯被磁化，磁性大大增强',
    '磁性看不见 → 用**吸起大头针的枚数**表示强弱（转换法），枚数是整数',
    '滑片先放在最右端 B（接入 10 Ω）：电流最小，保护电表',
  ],
  [
    `闭合开关：I = E/(R_c + Rr + R_A + r) = ${f2(E)}/(${f2(coilR(P_LO.turns))} + 10 + 0.01 + 0.1) ≈ ${f2(P_LO.I)} A`,
    `电磁铁吸起 **${P_LO.pins} 枚**大头针 —— 磁性出现了（电流太小，只吸得起 1 枚）`,
    '断电：大头针立刻落下、磁极标记消失 —— 电磁铁**通断即可控制磁性有无**',
    '铁芯左端 S、右端 N（或反之）：磁性最强处在**磁极**，针就挂在那一端',
  ],
  [
    `① 改电流（N = 10 不变）：滑片 10 Ω → 2 Ω，I ${f2(P_LO.I)} → ${f2(P_CUR.I)} A，吸 ${P_LO.pins} → ${P_CUR.pins} 枚`,
    `② 改匝数（滑片固定 8 Ω）：5 → 10 → 15 → 20 匝，吸 ${TN_SEQ.map((p) => p.pins).join(' → ')} 枚`,
    `③ 抽铁芯（N = 20、2 Ω）：吸 ${P_CUR.pins} → ${P_NO.pins} 枚 —— 磁性只剩约 1/4`,
    '比一比：每次只改一个量，其余保持相同（控制变量法）',
  ],
  [
    '断开后把电池两极对调（换向）再闭合：磁极 **N / S 互换**，吸针枚数**不变**',
    `数据表：I ${f2(P_LO.I)} / ${f2(P_CUR.I)} A → 吸 ${P_LO.pins} / ${P_CUR.pins} 枚；匝数 5→20 吸 0→${P_TN.pins} 枚；抽芯 ${P_CUR.pins}→${P_NO.pins} 枚`,
    '结论：**磁性 ∝ N·I·μ** —— 匝数越多、电流越大、插铁芯，磁性越强',
    '易错：把「吸针枚数」当成与电流成正比（枚数取整，只能看单调趋势）；把铁芯当导体串进电路',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '探究**电磁铁的磁性强弱**跟**电流大小、线圈匝数、有无铁芯**的关系，用吸起大头针的枚数把磁性「量」出来。',
  principle: [
    '**① 电磁铁的构造**：线圈 + 软铁芯。通电时线圈周围产生磁场，铁芯被**磁化**，磁性大大增强 —— 所以电磁铁比空线圈强得多。',
    '**② 磁性强弱由三个量决定**：线圈**匝数 N** 越多、通过线圈的**电流 I** 越大、插入**铁芯**（μ 变大），磁性越强，即 `磁性 ∝ N·I·μ`。',
    '**③ 转换法**：磁性看不见，用**吸起大头针的枚数**表示强弱。枚数只能取整数，所以它反映的是**单调趋势**，不是严格正比读数。',
    '**④ 电磁铁的优点**：**通断电即可控制磁性有无**，改变电流方向即可让 **N/S 磁极互换** —— 永磁铁做不到这两点。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、电流表（**${AMM_FS3} A 档**）、滑动变阻器（${f0(R_MIN)} ~ ${f0(RMAX)} Ω）、**电磁铁**（${TURNS_MIN} ~ ${TURNS_MAX} 匝线圈 + 软铁芯 + 大头针 4 枚）、导线。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、小灯泡、开关、电阻 5Ω、滑变、灵敏电流计、电流表、电压表、**电磁铁**，自由选取、连线搭建。',
    `**③ 为什么必须用 ${AMM_FS3} A 档**：线圈电阻只有 ${f2(coilR(TURNS_MIN))} ~ ${f2(coilR(TURNS_MAX))} Ω，串上滑变后电流仍在 ${f2(P_LO.I)} ~ ${f2(P_CUR.I)} A，接 ${AMM_FS} A 柱会打表。`,
    `**④ 为什么滑片不能推到 0 Ω**：Rr = 0、${TURNS_MIN} 匝时电流约 ${f1(iOf(0, TURNS_MIN))} A，超过 ${AMM_FS3} A 量程，所以本课滑片有效行程取 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 5 件器材 —— **电池组 → 开关 → 电流表 → 滑动变阻器 → 电磁铁**。',
      '看清构造：铁芯水平穿过线圈，线圈两端是两个接线柱（− / +），一整支电磁铁就是一段电阻。',
      '磁性用**吸起大头针的枚数**表示（转换法）：针挂在磁极那一端。',
      `滑片先放到**最右端 B**（接入 ${f0(RMAX)} Ω），闭合前电流最小，保护电表。`,
    ],
    [
      '点「▶ 演示」：闭合开关（滑片在保护位 10 Ω）。',
      `读数 **I ≈ ${f2(P_LO.I)} A**：电磁铁吸起 **${P_LO.pins} 枚**大头针，铁芯两端出现 N / S 磁极。`,
      '电流小，只吸得起 1 枚 —— 说明通电确实有磁性，但还很弱。',
      '断电：针立刻落下、磁极消失 ⇒ **通断电就能控制磁性有无**（电磁铁最实用的优点）。',
    ],
    [
      `改电流：N = 10 不变，滑片 10 Ω → 2 Ω，I ${f2(P_LO.I)} → ${f2(P_CUR.I)} A，吸 **${P_LO.pins} → ${P_CUR.pins} 枚**。`,
      `改匝数：滑片固定 8 Ω，匝数 5 → 10 → 15 → 20，吸 **${TN_SEQ.map((p) => p.pins).join(' → ')} 枚**。`,
      `抽铁芯：N = 20、2 Ω 时吸 ${P_CUR.pins} 枚，抽出铁芯只剩 **${P_NO.pins} 枚**（约 1/4）。`,
      '每一步只改一个量、其余不动 —— 这就是**控制变量法**。',
    ],
    [
      '断开后把电池两极**对调**（换向）再闭合：磁极 **N / S 互换**，吸针枚数**不变**。',
      `数据表：I ${f2(P_LO.I)} / ${f2(P_CUR.I)} A → ${P_LO.pins} / ${P_CUR.pins} 枚；匝数 5 → 20 匝 → 0 → ${P_TN.pins} 枚；抽芯 ${P_CUR.pins} → ${P_NO.pins} 枚。`,
      '结论一句：**磁性 ∝ N·I·μ**。',
      '易错：枚数取整，不能拿它算「电流翻倍磁性就翻倍」；铁芯不是导体，别串进电路。',
    ],
  ],
  notes: [
    [
      '连、拆电路时开关必须**断开**；滑片先置**阻值最大处**再闭合。',
      '电流表接 **3 A 柱**：本课电流可达 0.91 A，0.6 A 柱会打表。',
      '⚠ 线圈电阻只有 0.6 ~ 2.4 Ω，**必须串滑变限流**，否则电池近似短路。',
    ],
    [
      '通电时间要短：线圈会发热，电阻变大，读数会漂。',
      '大头针要吸在**磁极**那一端，别散落在桌面上影响计数。',
      '🔎 断电后针必须**全部落下**：若还挂着，说明断电不彻底或记错了数。',
    ],
    [
      '比较时必须**只改一个量**：比电流就不动匝数和铁芯，比匝数就把滑片停在 8 Ω。',
      `滑变接入电阻**不得小于 ${f0(R_MIN)} Ω**：再小电流会超过 ${AMM_FS3} A 量程。`,
      '⚠ 抽铁芯前要**先断电**，带电抽插会打火、也会让铁芯被磁化残留。',
    ],
    [
      '换向要**先断开开关**，再对调电源两极，不能带电拆线。',
      '**枚数取整**：0.9 枚和 1.1 枚都记 0 枚 / 1 枚，只能看趋势不能求比例。',
      '易错：把「吸针多」说成「磁性强」是对的，但把「磁性最强处」说成线圈中部是错的 —— 在**磁极**两端。',
    ],
  ],
  conclusion: [
    '器材与接法：电池组、开关、电流表（**3 A 档**）、滑变、电磁铁**串联**；滑片先置最大阻值。',
    `通电 → 吸起 **${P_LO.pins} 枚**大头针 ⇒ **通电线圈有磁性**，铁芯被磁化后更强；断电立刻失磁。`,
    `改电流 ${f2(P_LO.I)} → ${f2(P_CUR.I)} A：${P_LO.pins} → **${P_CUR.pins} 枚**；改匝数 5 → 20：0 → **${P_TN.pins} 枚**；抽铁芯：${P_CUR.pins} → **${P_NO.pins} 枚**。`,
    '结论：**电磁铁的磁性 ∝ N·I·μ**；通断电可控磁性有无，换向可改磁极（N/S 互换）。',
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：通电吸起大头针', '▶ 演示：三个变量逐个改', '▶ 演示：换向与结论'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：E = ${f2(E)} V、r = ${rIn} Ω、滑变 0 ~ ${f0(RMAX)} Ω（本课有效行程 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω）、电流表内阻 ${AMM_R} Ω、线圈 ${RPT} Ω/匝（全部由引擎 CFG 派生：EM_R_PER_TURN / EM_CORE_MU / EM_PIN_K / EM_PIN_MAX）。I = E/(R_c + Rr + R_A + r)，R_c = ${RPT}×N：N = 10、Rr = 10 Ω → I = ${f2(P_LO.I)} A；Rr = 2 Ω → I = ${f2(P_CUR.I)} A。磁性判据 N·I·μ，大头针枚数 = ⌊N·I·μ / ${PIN_K}⌋ 且封顶 ${PIN_MAX} 枚：${P_LO.pins} / ${P_CUR.pins} / ${P_TN.pins} / 抽芯 ${P_NO.pins} 枚。画布上可点开关通断、点电池对调两极、拖滑片改电流；面板下方按钮可改匝数（5 / 10 / 15 / 20）、抽插铁芯、对调两极（点「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：E = ${f2(E)} V、滑变 ${f0(R_MIN)} ~ ${f0(RMAX)} Ω、线圈 ${RPT} Ω/匝。I = ${f2(P_LO.I)} / ${f2(P_CUR.I)} A → 吸 ${P_LO.pins} / ${P_CUR.pins} 枚；匝数 5→20 吸 0→${P_TN.pins} 枚；抽芯 ${P_CUR.pins}→${P_NO.pins} 枚（枚数 = ⌊N·I·μ/${PIN_K}⌋，封顶 ${PIN_MAX}）。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教九年级全一册 · 第二十章 电与磁 · 第 3 节 电磁铁 电磁继电器'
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
 * 下横线 电池组 → 电磁铁（两条引线）→ 开关；电磁铁浮在回路中央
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
  /* 电磁铁：浮在回路中央；上方留出「铁芯抽出」的抬升空间，下方留出大头针下垂空间 */
  const topLim = yBoxBot + 26 * s
  const botLim = yB - 36 * s
  const emW = Math.max(96 * s, Math.min(loopW * 0.62, 330 * s))
  const emH = Math.max(52 * s, Math.min(emW * 0.44, (botLim - topLim) * 0.54))
  const ex = cx
  const ey = topLim + emH / 2 + 6 * s
  const emBot = ey + emH / 2
  const leadL = ex - emW * 0.22
  const leadR = ex + emW * 0.22
  const gap = 15 * s
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  return {
    loopW, loopH, s, cx, xL, xR, yT, yB, midY, RW, bxL, bxR, boxH, yBoxTop, yBox, yBoxBot, jog,
    hMet, hBat, hSw, battX, swX, gap, pMin, pMax,
    ex, ey, emW, emH, emBot, leadL, leadR,
  }
}

/** 电流路径（红点：电源 + → 沿下边 → 电磁铁左引线 → 线圈 → 右引线 → 开关 → 电流表 ↑ → 滑变 ← → 回电源） */
function pathPoints(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hBat, hSw, battX, swX, bxL, bxR, jog, yBoxTop, yBox, leadL, leadR, emBot } = LG
  return [
    { x: battX + hBat, y: yB },
    { x: leadL, y: yB }, { x: leadL, y: emBot - 4 },
    { x: leadR, y: emBot - 4 }, { x: leadR, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
    { x: xR, y: yB }, { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: battX - hBat, y: yB },
  ]
}

/* ==================== 状态机 ==================== */
/** 滑片位置（1 = 最右 B、接入最大；0 = 最左 A、接入 R_MIN） */
function sliderAuto(step, t) {
  if (step === 1) return 1
  if (step === 2) {
    if (t <= TL2.M1[0]) return 1
    if (t < TL2.M1[1]) return 1 - smooth((t - TL2.M1[0]) / (TL2.M1[1] - TL2.M1[0])) * (1 - rOf(R_MIN))
    if (t < TL2.BACK[0]) return rOf(R_MIN)
    if (t < TL2.BACK[1]) return rOf(R_MIN) + smooth((t - TL2.BACK[0]) / (TL2.BACK[1] - TL2.BACK[0])) * (rOf(8) - rOf(R_MIN))
    if (t < TL2.M3[0]) return rOf(8)
    if (t < TL2.M3[1]) return rOf(8) - smooth((t - TL2.M3[0]) / (TL2.M3[1] - TL2.M3[0])) * (rOf(8) - rOf(R_MIN))
    return rOf(R_MIN)
  }
  return 1
}

/** 匝数：③ 里按 5 → 10 → 15 → 20 逐档跳 */
function turnsAuto(step, t) {
  if (step !== 2) return TURNS_DEF
  let v = TURNS_DEF
  for (let i = 0; i < TL2.TN.length; i++) if (t >= TL2.TN[i]) v = TN_SEQ[i].turns
  return v
}

/** 铁芯：③ 的 M3 之后抽出 */
function coreAuto(step, t) {
  if (step !== 2) return true
  return t < TL2.CORE
}

function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) {
    lever = user.sw !== null ? (user.sw ? 1 : 0)
      : t < TL1.OFF ? clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
        : clamp01(1 - (t - TL1.OFF) / (TL1.OFF1 - TL1.OFF))
  } else if (step === 2 || step === 3) {
    /* ③ 全程闭合；④ 换向演示也需要带电，否则看不到 N/S */
    lever = user.sw !== null ? (user.sw ? 1 : 0) : 1
  }
  const on = lever >= 0.999
  const revAuto = step === 3 && t >= TL3.REV
  const rev = user.rev !== null ? !!user.rev : revAuto
  const r = user.r !== null ? clamp01(user.r) : (step === 0 ? 1 : (step === 3 ? 0 : sliderAuto(step, t)))
  const Rr = RrOf(r)
  const turns = user.turns !== null ? user.turns
    : (step === 0 || step === 1 ? TURNS_DEF : (step === 3 ? TURNS_MAX : turnsAuto(step, t)))
  const core = user.core !== null ? !!user.core : (step === 0 || step === 1 ? true : (step === 3 ? true : coreAuto(step, t)))
  const Iw = iOf(Rr, turns)
  const I = on ? Iw : 0
  const S = strengthOf(I, turns, core)
  /* 磁极：b 端（右）接 + 即电流从右端流入 ⇒ N 在右；换向则 N 到左 */
  const nRight = rev ? -1 : 1
  return {
    lever, on, rev, r, Rr, turns, core, Iw, I,
    strength: S, pins: pinsOf(S), nRight,
    manual: user.sw !== null || user.r !== null || user.turns !== null || user.core !== null || user.rev !== null,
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

/** 任意方向角的箭头 */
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

/* ==================== 电磁铁（横躺：软铁芯穿过密绕线圈，磁极在铁芯两端） ==================== */

/** 磁感线：绕铁芯的闭合环，疏密 / 浓淡 / 层数随 磁性 = N·I·μ 变；外部 N → S */
function drawEMField(ctx, ex, ey, coreL, coreR, coreH, nRight, ui, s) {
  if (!ui.on || ui.strength <= 1e-6) return
  const maxS = strengthOf(iOf(R_MIN, TURNS_MAX), TURNS_MAX, true)
  const k = Math.min(1, ui.strength / maxS)
  const layers = 1 + Math.round(2 * k)
  const col = '#A78BFA'
  for (let i = 0; i < layers; i++) {
    const grow = 9 * s + i * 11 * s * (0.5 + k)
    const op = 0.74 - 0.13 * i
    ctx.save()
    ctx.strokeStyle = `rgba(186,160,255,${op.toFixed(2)})`
    ctx.lineWidth = (1.3 + 0.7 * k) * s
    ctx.setLineDash([4.4 * s, 3.2 * s])
    for (const dir of [-1, 1]) {
      const yA = ey + dir * (coreH / 2)
      ctx.beginPath()
      ctx.moveTo(coreR, yA)
      ctx.bezierCurveTo(coreR + grow * 0.9, yA + dir * grow, coreL - grow * 0.9, yA + dir * grow, coreL, yA)
      ctx.stroke()
    }
    ctx.setLineDash([])
    /* 切向箭头：外部磁感线由 N 极出发回到 S 极 */
    const yTop = ey - coreH / 2 - grow * 0.78
    const xMid = (coreL + coreR) / 2
    arrowAt(ctx, xMid, yTop, nRight > 0 ? Math.PI : 0, col, 2.9 * s)
    const yBot = ey + coreH / 2 + grow * 0.78
    arrowAt(ctx, xMid, yBot, nRight > 0 ? 0 : Math.PI, col, 2.9 * s)
    ctx.restore()
  }
  /* 铁芯内部：S → N 的虚线（磁化方向） */
  ctx.save()
  ctx.strokeStyle = `rgba(37,99,235,${(0.30 + 0.35 * k).toFixed(2)})`
  ctx.lineWidth = 1.1 * s
  ctx.setLineDash([3 * s, 3 * s])
  for (const q of [-0.26, 0, 0.26]) {
    ctx.beginPath()
    ctx.moveTo(coreL + 6 * s, ey + q * coreH)
    ctx.lineTo(coreR - 6 * s, ey + q * coreH)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()
}

/** 大头针：吸在磁极那一端（有/无铁芯都吸得住，只是枚数差很多）；断电整列落到台面 */
function drawPins(ctx, xPin, yAttach, ex, emW, pins, on, s) {
  const len = 11 * s
  if (on && pins > 0) {
    const gap = pins > 1 ? Math.min(5.2 * s, (40 * s) / (pins - 1)) : 0
    for (let i = 0; i < pins; i++) {
      const off = (i - (pins - 1) / 2) * gap
      const px = xPin + off
      const py = yAttach + 1 + Math.abs(off) * 0.22
      ctx.save()
      ctx.strokeStyle = '#C7D2DE'
      ctx.lineWidth = 2.0 * s
      ctx.lineCap = 'round'
      ctx.beginPath(); ctx.moveTo(px, yAttach); ctx.lineTo(px, py + len); ctx.stroke()
      ctx.fillStyle = '#E4EBF2'
      ctx.strokeStyle = '#6B7684'
      ctx.lineWidth = 0.7 * s
      ctx.beginPath(); ctx.arc(px, py + len + 1.6 * s, 2.2 * s, 0, Math.PI * 2); ctx.fill(); ctx.stroke()
      ctx.restore()
    }
    return
  }
  /* 断电：4 枚针横躺在电磁铁下方 */
  const yLie = yAttach + 14 * s
  for (let i = 0; i < PIN_MAX; i++) {
    const px = ex - emW * 0.16 + i * (emW * 0.09)
    ctx.save()
    ctx.strokeStyle = 'rgba(141,153,166,0.72)'
    ctx.lineWidth = 1.4 * s
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(px, yLie); ctx.lineTo(px + 9 * s, yLie + 1.5 * s); ctx.stroke()
    ctx.fillStyle = 'rgba(191,201,212,0.8)'
    ctx.beginPath(); ctx.arc(px + 10 * s, yLie + 1.7 * s, 1.6 * s, 0, Math.PI * 2); ctx.fill()
    ctx.restore()
  }
}

/** 电磁铁：铁芯 + 密绕线圈（圈数 = 匝数）+ 接线柱 + 磁极 + 磁感线 + 大头针 */
function drawEMStage(ctx, LG, ui, s) {
  const { ex, ey, emW, emH, emBot, leadL, leadR, yB } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const coreH = emH * 0.34
  const coilW = emW * 0.56
  const coilH = emH * 0.74
  const coilL = ex - coilW / 2
  /* 注意：不要再用 coilR 作变量名 —— 模块顶层有同名函数 coilR(n)，会遮蔽成函数导致 NaN */
  const coilRt = ex + coilW / 2
  /* 软铁芯比线圈略长：实物两端各露 10%~20% 线圈长，这里取总长 = 线圈长 × 1.40 */
  const coreW = coilW * 1.40
  const coreL = ex - coreW / 2
  const coreR = ex + coreW / 2
  const core = ui.core
  const hot = on ? Math.min(1, Math.abs(ui.I) / P_CUR.I) : 0

  /* 引线：线圈两端接线柱 → 下边导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = 2.0 * s + 0.6; ctx.lineCap = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.7)'; ctx.shadowBlur = 6 }
  ctx.beginPath()
  ctx.moveTo(leadL, emBot - 2 * s); ctx.lineTo(leadL, yB)
  ctx.moveTo(leadR, emBot - 2 * s); ctx.lineTo(leadR, yB)
  ctx.stroke()
  ctx.restore()
  /* 两个接线柱（− / +） */
  const posts = [[leadL, '−'], [leadR, '+']]
  for (const [px, nm] of posts) {
    ctx.beginPath(); ctx.arc(px, emBot - 3 * s, 3.0 * s, 0, Math.PI * 2)
    ctx.fillStyle = on ? '#FFD54F' : '#90A4AE'; ctx.fill()
    ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1 * s; ctx.stroke()
    txt(ctx, nm, px + (nm === '−' ? -6 * s : 6 * s), emBot - 3 * s, { color: '#90A4AE', fs: 7.6 * s, weight: 900, align: nm === '−' ? 'right' : 'left' })
  }

  /* 铁芯：插入时水平穿过线圈；抽出时改为筒右上方一段倾斜铁芯 + 虚线轨迹（不压滑变、不遮大头针） */
  if (core) {
    ctx.save()
    rr(ctx, coreL, ey - coreH / 2, coreW, coreH, coreH / 2)
    ctx.fillStyle = '#9DA8B4'
    ctx.fill()
    ctx.strokeStyle = '#6B7684'
    ctx.lineWidth = 1.1 * s
    ctx.stroke()
    rr(ctx, coreL + 8 * s, ey - coreH / 2 + 3.4 * s, coreW - 16 * s, 3.2 * s, 1.6 * s)
    ctx.fillStyle = 'rgba(240,244,249,0.42)'; ctx.fill()
    ctx.restore()
  } else {
    /* 抽芯：只在筒顶上方写一行小字（正好落在筒与滑变之间的空隙里），不另画铁芯以免压到电流表 */
    txt(ctx, '铁芯已抽出', ex, ey - coilH / 2 - 9 * s, { color: '#FFB74D', fs: 7.0 * s, weight: 900, align: 'center' })
  }

  /* 磁感线（画在铁芯之上、线圈之下）：无铁芯也画，只是层数随 N·I·μ 变少 */
  drawEMField(ctx, ex, ey, coreL, coreR, coreH, ui.nRight, ui, s)

  /* 抽芯：线圈是空心筒 —— 中段垫暗色 + 两端画管口椭圆，一眼看出铁芯不在里面 */
  if (!core) {
    rr(ctx, coilL + 1, ey - coreH / 2 - 0.5, coilW - 2, coreH + 1, coreH / 2)
    ctx.fillStyle = 'rgba(8,15,28,0.96)'
    ctx.fill()
    ctx.strokeStyle = 'rgba(120,144,156,0.45)'
    ctx.lineWidth = 1
    ctx.stroke()
    for (const mx of [coilL + 1.5, coilRt - 1.5]) {
      ctx.beginPath()
      ctx.ellipse(mx, ey, Math.max(1.6 * s, coreH * 0.16), coreH / 2, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#0A1524'; ctx.fill()
      ctx.strokeStyle = 'rgba(144,164,174,0.75)'; ctx.lineWidth = 1.1 * s; ctx.stroke()
    }
  }

  /* 线圈：逐圈画椭圆，圈数 = 匝数（5~20 可调），圈间略重叠 ⇒ 读起来像密绕 */
  const n = Math.max(TURNS_MIN, Math.min(TURNS_MAX, ui.turns))
  const stepX = coilW / n
  const coilCol = on
    ? `rgb(${Math.round(201 + 36 * hot)},${Math.round(129 + 34 * hot)},${Math.round(62 - 12 * hot)})`
    : '#C8813E'
  ctx.save()
  ctx.strokeStyle = coilCol
  ctx.lineWidth = 1.9 * s
  ctx.lineCap = 'round'
  for (let i = 0; i < n; i++) {
    const cx0 = coilL + (i + 0.5) * stepX
    ctx.beginPath()
    ctx.ellipse(cx0, ey, Math.max(1.6 * s, stepX * 0.58), coilH / 2, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  /* 线圈外框（限定绕组的上下边界） */
  ctx.save()
  ctx.strokeStyle = hexA(coilCol, 0.8)
  ctx.lineWidth = 1.1 * s
  rr(ctx, coilL, ey - coilH / 2, coilW, coilH, 4 * s)
  ctx.stroke()
  ctx.restore()

  /* 磁极标注：N 红 / S 蓝。一律标在线圈（铁芯）两端"上方"，避开右端电流表的档位胶囊 */
  if (on) {
    const pY = ey - Math.max(coilH / 2, coreH / 2) - 8 * s
    const pL = (core ? coreL : coilL) + 8 * s
    const pR = (core ? coreR : coilRt) - 8 * s
    txt(ctx, 'N', ui.nRight > 0 ? pR : pL, pY, { color: '#EF5350', fs: 12 * s, weight: 900, align: 'center' })
    txt(ctx, 'S', ui.nRight > 0 ? pL : pR, pY, { color: '#42A5F5', fs: 12 * s, weight: 900, align: 'center' })
  }
  /* 抽出状态由 "铁芯已抽出" 小字 + 空心筒表达 */

  /* 大头针：吸在磁极那端；有铁芯吸到铁芯端面，无铁芯吸附范围收窄到线圈端面 */
  if (core) drawPins(ctx, ex + ui.nRight * (emW / 2 - 12 * s), ey + coreH / 2, ex, emW, on ? ui.pins : 0, on, s)
  else drawPins(ctx, ex + ui.nRight * (coilW / 2 + 2 * s), ey + coilH / 2, ex, emW, on ? ui.pins : 0, on, s)

  /* 读数：只留两行短字，落在两根引线之间（引线在 ±22% emW，间距够，不切断导线） */
  const l1 = on ? `吸 ${ui.pins} 枚` : '断电 0 枚'
  const l2 = on ? `磁性 ${f2(ui.strength)} N·A` : '无磁性'
  const fs1 = 9.4 * s
  const fs2 = 7.2 * s
  const meas = (str, fsz) => { ctx.save(); ctx.font = `900 ${fsz}px ${FONT}`; const w = ctx.measureText(str).width; ctx.restore(); return w }
  const bw = Math.max(meas(l1, fs1), meas(l2, fs2)) + 12
  const pby = emBot + 12 * s
  rr(ctx, ex - bw / 2, pby - fs1 * 0.86, bw, fs1 + fs2 + 8 * s, 4)
  ctx.fillStyle = 'rgba(7,13,26,0.94)'; ctx.fill()
  ctx.strokeStyle = hexA(on ? '#FFD54F' : '#78909C', 0.4); ctx.lineWidth = 0.8; ctx.stroke()
  txt(ctx, l1, ex, pby, { color: on ? '#FFE082' : '#90A4AE', fs: fs1, weight: 900, align: 'center' })
  txt(ctx, l2, ex, pby + fs2 + 4 * s, { color: on ? '#FFCC80' : '#78909C', fs: fs2, weight: 800, align: 'center' })
}

/* ① 认器材：高亮框（电池组 → 开关 → 电流表 → 滑变 → 电磁铁），每件一个独立框 */
function hlBox(LG, i) {
  const { s, yB, yT, midY, xR, bxL, RW, yBoxBot, battX, swX, hBat, hSw, hMet, ex, ey, emW, emH } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 40 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 50 * s] }
  if (i === 2) return { circ: [xR, midY, hMet + 9 * s] }
  if (i === 3) return { rect: [bxL - 9 * s, yT - 8 * s, RW + 18 * s, yBoxBot - yT + 18 * s] }
  return { rect: [ex - emW / 2 - 9 * s, ey - emH / 2 - 9 * s, emW + 18 * s, emH + 18 * s] }
}

/* ==================== 舞台：电路回路 + 电磁铁 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx) {
  const { s, loopW, cx, xL, xR, yT, yB, midY, bxR, jog, hMet, hBat, hSw, battX, swX } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const ax = LG.pMin + ui.r * (LG.pMax - LG.pMin)
  const dirSign = ui.rev ? -1 : 1

  /* 导线 */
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

  /* 电流方向箭头（红）：换向后整圈反向 */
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

  /* 电磁铁（回路中央） */
  drawEMStage(ctx, LG, ui, s)

  /* 电池组 + 开关（底边） */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink, flip: ui.rev })
  txt(ctx, `电池组 ${f2(E)} V`, battX, yB + 16 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 ${f2(E)} V`, 7.6 * s, loopW * 0.24), weight: 800, align: 'center' })
  txt(ctx, ui.rev ? '（已对调两极：磁极互换）' : '（点电池可对调两极）', battX, yB + 27 * s, { color: ui.rev ? '#FFB74D' : '#78909C', fs: 6.8 * s, weight: 700, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 16 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })

  /* 滑动变阻器（上边）：滑片位置 + 接入电阻合成一行放在盒上方 */
  drawStageRheo(ctx, LG, ui, 1, clock)
  const rTxt = sliderText(ui.r, ui.Rr)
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

/* ④ 结论横幅（画在舞台底部） */
function drawBanner(ctx, G, text, col) {
  const w = Math.min(G.stageW - 20, 520)
  const x = G.cx - w / 2
  const y = G.stageBot - 26
  rr(ctx, x, y, w, 24, 12)
  ctx.fillStyle = hexA(col, 0.2); ctx.fill()
  ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, G.cx, y + 12.5, { color: col, fs: fitFs(ctx, text, 9.4, w - 20), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', purple = '#C4B5FD', grey = '#78909C', green = '#81C784'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['实验方法', '转换法', gold], ['电流表', '3 A 档', blue], ['大头针', `4 枚`, purple]],
      status: k >= 5 ? '✓ 5 件器材认全：滑片在保护位、针摆在磁极下方' : `○ 认识器材与接法（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1 || step === 2) {
    let status
    if (!ui.on) status = step === 1 ? '○ 断开：磁性消失，大头针全部落下' : '○ 已断电'
    else if (step === 1) status = t >= TL1.TH ? `● 通电：吸起 ${ui.pins} 枚 ⇒ 电磁铁有磁性` : '● 刚合闸：看针被吸起几枚'
    else status = `● ${ui.turns} 匝 · ${ui.core ? '有铁芯' : '无铁芯'} · I = ${f2(ui.I)} A → 吸 ${ui.pins} 枚`
    return {
      tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['磁性 N·I·μ', on2(ui) ? `${f2(ui.strength)}` : '0', ui.on ? purple : grey], ['大头针', `${ui.on ? ui.pins : 0} 枚`, ui.on ? gold : grey]],
      status,
      col: ui.on ? (ui.pins > 0 ? '#66BB6A' : '#FFB74D') : '#90A4AE',
    }
  }
  return {
    tiles: [['匝数', t >= TL3.B ? `${TURNS_MIN}→${TURNS_MAX}` : '—', t >= TL3.B ? green : grey], ['电流', t >= TL3.B ? `${f2(P_LO.I)}→${f2(P_CUR.I)} A` : '—', t >= TL3.B ? blue : grey], ['抽铁芯', t >= TL3.C ? `${P_CUR.pins}→${P_NO.pins} 枚` : '—', t >= TL3.C ? gold : grey]],
    status: t >= TL3.CONC ? '磁性 ∝ N·I·μ；通断可控、换向换极' : '正在处理数据……',
    col: t >= TL3.CONC ? '#66BB6A' : '#90A4AE',
  }
}
const on2 = (ui) => ui.on

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  const T = '电磁铁磁性强弱的影响因素'
  txt(ctx, T, x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, T, 11.0, w - 78), weight: 900 })
  const sub = [
    '认识器材与接法：线圈 + 铁芯，滑片置保护位',
    '通电吸起大头针（转换法）· 断电立刻失磁',
    '三个变量：电流 / 匝数 / 有无铁芯',
    '换向看磁极 · 结论：磁性 ∝ N·I·μ',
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
      { t: '回路：电池组 → 开关 → 电流表（3 A 档）→ 滑变 → 电磁铁', col: '#CFD8DC' },
      { t: '电磁铁 = 线圈 + 铁芯：通电后铁芯被磁化，磁性大增', col: '#FFD54F' },
      { t: '转换法：用吸起大头针的枚数表示磁性强弱', col: '#7DD3FC' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '断开开关：I = 0 ⇒ 磁性消失、磁极消失', col: '#CFD8DC' },
        { t: '大头针全部落下 —— 磁性随电流一起消失', col: '#7DD3FC' },
        { t: '这正是电磁铁「通断可控」的优点', col: '#FFD54F' },
      ]
    }
    return [
      { t: `I = E/(R_c + Rr + R_A + r) = ${f2(ui.I)} A`, col: '#A5D6A7', big: true },
      { t: `R_c = ${RPT} Ω/匝 × ${ui.turns} 匝 = ${f2(coilR(ui.turns))} Ω`, col: '#7DD3FC', mono: true },
      { t: `磁性 = N·I·μ = ${f2(ui.strength)} ⇒ 吸 ${ui.pins} 枚针`, col: '#FFD54F', mono: true },
    ]
  }
  if (step === 2) {
    return [
      { t: `N = ${ui.turns} 匝 · I = ${f2(ui.I)} A · μ = ${ui.core ? '1（有铁芯）' : `${MU_CORE}（无铁芯）`}`, col: '#A5D6A7' },
      { t: `磁性 N·I·μ = ${f2(ui.strength)} → 枚数 = ⌊${f2(ui.strength)}/${PIN_K}⌋ = ${ui.pins} 枚`, col: '#C4B5FD', mono: true },
      { t: '枚数取整：只看单调趋势，不能求比例', col: '#FFD54F' },
    ]
  }
  return [
    { t: `电流：${f2(P_LO.I)} → ${f2(P_CUR.I)} A ⇒ 针 ${P_LO.pins} → ${P_CUR.pins} 枚`, col: '#A5D6A7' },
    { t: `匝数：${TURNS_MIN} → ${TURNS_MAX} 匝 ⇒ 针 ${TN_SEQ[0].pins} → ${P_TN.pins} 枚`, col: '#7DD3FC' },
    { t: `抽铁芯：μ 1 → ${MU_CORE} ⇒ 针 ${P_CUR.pins} → ${P_NO.pins} 枚`, col: '#FFD54F' },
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

/** 记录表：步① 揭示第 1 行；步② 逐行揭示；步③ 全开 */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 126
  darkPanel(ctx, x, y, w, h)
  const rows = [
    { nm: '1', p: P_LO, tag: '电流小' },
    { nm: '2', p: P_CUR, tag: '电流大' },
    { nm: '3', p: P_TN, tag: `匝数 ${TURNS_MAX}` },
    { nm: '4', p: P_NO, tag: '抽铁芯' },
  ]
  let shown = 0
  if (step === 1) shown = t >= TL1.TH ? 1 : 0
  else if (step === 2) {
    shown = 1
    if (t >= TL2.R2) shown = 2
    if (t >= TL2.R3) shown = 3
    if (t >= TL2.CORE) shown = 4
  } else shown = 4
  const title = `记录表：每行只改一个量`
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })

  const cN = x + 30, cTg = x + 96, cN2 = x + 152, cI = x + 200, cPin = x + 256
  txt(ctx, '次', cN, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, '变量', cTg, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, '匝数', cN2, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, '针 / 枚', cPin, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  const live = ui.manual && ui.on
  rows.forEach((row, i) => {
    const yy = y + 54 + i * 15
    const on = i < shown || (live && i === 0)
    const use = live && i === 0
    if (on) {
      rr(ctx, x + 11, yy - 9.2, w - 22, 12.4, 4)
      ctx.fillStyle = use ? 'rgba(129,199,132,0.12)' : 'rgba(255,213,79,0.07)'
      ctx.fill()
    }
    const I = use ? ui.I : row.p.I
    const pins = use ? ui.pins : row.p.pins
    const turns = use ? ui.turns : row.p.turns
    txt(ctx, use ? '手' : row.nm, cN, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center' })
    txt(ctx, row.tag, cTg, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: fitFs(ctx, row.tag, 7.4, 54), weight: 800, align: 'center' })
    txt(ctx, on ? String(turns) : '—', cN2, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.6, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(I) : '—', cI, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.6, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? String(pins) : '—', cPin, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.8, weight: 900, align: 'center', font: MONO })
  })
  const foot = step === 1
    ? (shown >= 1 ? `I = ${f2(P_LO.I)} A 只能吸起 ${P_LO.pins} 枚：有磁性但很弱` : '闭合开关后读出 I 与吸起枚数，记入本表')
    : (shown >= 4 ? `枚数只随三个量单调变：电流↑ 匝数↑ 有铁芯 ⇒ 针多` : '继续逐个改量，逐行记录')
  txt(ctx, foot, x + w / 2, y + 110, { color: shown >= 1 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 8.0, w - 22), weight: 900, align: 'center' })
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
  if (step === 1 || step === 2) y = tableCard(ctx, G, step, t, ui, y)
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['电磁铁 = 线圈 + 铁芯 · 磁性用吸针枚数表示（转换法）', '#66BB6A', true] : ['观察：5 件器材怎么串？线圈绕在铁芯上', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['断开：磁性消失，大头针全部落下（通断可控）', '#90A4AE', true]
    else if (t >= TL1.TH) rt = [`通电吸起 ${ui.pins} 枚大头针 ⇒ 电磁铁有磁性（磁性 ${f2(ui.strength)}）`, '#66BB6A', true]
    else rt = ['观察：合闸瞬间大头针有什么变化？', '#FFD54F', false]
  } else if (step === 2) {
    if (ui.manual) rt = [`手动：${ui.turns} 匝 · ${ui.core ? '有铁芯' : '无铁芯'} · I = ${f2(ui.I)} A ⇒ ${ui.pins} 枚`, '#66BB6A', true]
    else if (t >= TL2.CONC) rt = [`针数：电流 ${P_LO.pins}→${P_CUR.pins} · 匝数 0→${P_TN.pins} · 抽芯 ${P_CUR.pins}→${P_NO.pins}`, '#66BB6A', true]
    else rt = [`观察：${ui.turns} 匝 · I = ${f2(ui.I)} A ⇒ 吸 ${ui.pins} 枚`, '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? ['磁性 ∝ N·I·μ｜通断可控磁性有无｜换向改磁极 N/S', '#66BB6A', true] : ['换向：磁极 N/S 互换，吸针枚数不变', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 5 ? '滑片在保护位 · 针摆磁极下方' : '按顺序认识 5 件器材与接法', '#90A4AE'],
    ]
  }
  if (step === 1 || step === 2) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`N = ${ui.turns} 匝`, '#A5D6A7'])
    if (ui.on) {
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`吸 ${ui.pins} 枚`, '#FFE082'])
      out.push([ui.core ? '有铁芯' : '⚠ 无铁芯', ui.core ? '#C4B5FD' : '#FFB74D'])
    } else {
      out.push(['失磁：针已落下', '#90A4AE'])
    }
    return out
  }
  return [
    [ui.rev ? '⊗ 已换向：N ↔ S' : '⊙ 未换向', ui.rev ? '#FFB74D' : '#90A4AE'],
    [`磁性 ∝ N·I·μ`, '#C4B5FD'],
  ]
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], chipsOf(step, ui))

  /* 底部旁白字幕 */
  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci].replace(/\*\*/g, '')}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.0, capMaxW), weight: 700 })

  const LG = loopGeom(G)
  topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
  const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
  drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx)
  const legY = Math.min(LG.yB + 44 * LG.s, G.stageBot - 2)
  drawLegend(ctx, G, legY, ui.on)
  if (step === 3 && t >= TL3.CONC) drawBanner(ctx, G, '磁性 ∝ N·I·μ ｜ 通断可控磁性 ｜ 换向改磁极', '#66BB6A')
  if (!L.narrow) drawPanel(ctx, G, step, t, ui)
}

function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render(
    { id: `pal-${type}`, closed: true, showRead: false, f: 0.4, turns: 10, core: true },
    { bright: 0.55, frac: 0.35, I: 0, sign: 0, bmag: 0, f: 0.4, rays: false, pins: 0, nside: -1 }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

/* ==================== React 外壳 ==================== */
export default function ElectromagnetScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0,
    sw: null, r: null, turns: null, core: null, rev: null,
    wireColor: '#F44336',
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
      if (ui.on) s.flow = (s.flow + dt * (18 + 26 * (Math.abs(ui.I) / P_CUR.I))) % 23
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${s.turns === null ? 'a' : s.turns}|${s.core === null ? 'a' : s.core ? 1 : 0}|${s.rev === null ? 'a' : s.rev ? 1 : 0}|${ui.on ? 1 : 0}|${ui.pins}|${Math.floor(s.t * 10)}`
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

  function resetUser(s) {
    s.sw = null
    s.r = null
    s.turns = null
    s.core = null
    s.rev = null
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.dinged = false
    resetUser(s)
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
      resetUser(cur)
      dragRef.current = false
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 手动控制：改匝数 / 抽插铁芯 / 对调两极（等价于实物操作） */
  function setTurns(n) {
    const cur = S.current
    cur.turns = n
    cur.run = false
    cur.sw = cur.sw === null ? true : cur.sw
    lastKey.current = ''
    ding('ok')
    bump()
  }
  function toggleCore() {
    const cur = S.current
    const st = stateOf(cur.step, cur.t, cur)
    cur.core = !st.core
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump()
  }
  function toggleRev() {
    const cur = S.current
    const st = stateOf(cur.step, cur.t, cur)
    cur.rev = !st.rev
    lastKey.current = ''
    ding('ok')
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
    if (cur.step === 0) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = loopGeom(G)
    const sc = LG.s
    if (cur.step !== 3 && Math.abs(dx - LG.swX) <= LG.hSw + 14 * sc && Math.abs(dy - LG.yB) <= 28 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.sw = !st.on
      lastKey.current = ''
      ding(cur.sw ? 'ok' : 'warn')
      bump()
      return
    }
    if (Math.abs(dx - LG.battX) <= LG.hBat + 10 * sc && Math.abs(dy - LG.yB) <= 26 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.rev = !st.rev
      lastKey.current = ''
      ding('ok')
      bump()
      return
    }
    if (cur.step === 3) return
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

  /* 侧栏 live 卡（3 项，与画布读数同源） */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['实验方法', '转换法', GOLD_D, '方法'],
      ['电流表', '3 A 档', '#1565C0', '3 A'],
      ['滑变行程', `${f0(R_MIN)}~${f0(RMAX)} Ω`, '#6A1B9A', '滑变'],
    ]
  } else if (step === 1 || step === 2) {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['磁性 N·I·μ', ui.on ? f2(ui.strength) : '0', ui.on ? '#6A1B9A' : '#78909C', '磁性'],
      ['吸起大头针', `${ui.on ? ui.pins : 0} 枚`, ui.on ? GOLD_D : '#78909C', '针'],
    ]
  } else {
    liveItems = [
      ['电流档', `${f2(P_LO.I)}→${f2(P_CUR.I)} A`, '#1565C0', 'I'],
      ['匝数档', `${TURNS_MIN}→${TURNS_MAX}`, '#2E7D32', 'N'],
      ['抽芯后', `${P_NO.pins} 枚`, GOLD_D, '抽芯'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电磁铁磁性强弱的影响因素'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物）。按「Tab2 开工体检」6 条：
       器材栏正名（小灯泡 / 电阻 5Ω / 电流表 / 灵敏电流计 / 滑动变阻器 / 电磁铁）+ hint 落到本课操作 */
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
            hint={`点右侧器材加入 → 拖拽移动 → 点接线柱连线。把「电池组 → 开关 → 电流表 → 滑动变阻器 → 电磁铁」串成一个回路：电磁铁两柱（− / +）就是线圈两端，整支电磁铁相当于一段电阻；电流表接 3A 柱（本课电流可达 ${f2(P_CUR.I)} A，0.6A 柱会打表），滑变「一上一下」接入（A、D 两柱），闭合开关前把滑片移到阻值最大处。轻点开关通断：通电后铁芯两端出现 N / S 磁极并吸起大头针，断电立刻掉针；**Shift + 单击电磁铁**可改线圈匝数（${TURNS_MIN}→${TURNS_MAX} 循环），**双击电磁铁**插 / 抽软铁芯，两者都能看到吸起枚数变化。点滑片改电流，电流越大吸得越多；点电池两极可对调（换向），磁极 N / S 互换而吸针枚数不变。注意：线圈只有 ${f2(coilR(TURNS_MIN))} ~ ${f2(coilR(TURNS_MAX))} Ω，必须串滑变限流，滑片不要推到 0 Ω；通电时间要短，线圈会发热；大头针要吸在磁极那一端才好数。`}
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
              { type: 'rheostat', name: '滑动变阻器', icon: thumb('rheostat') },
              { type: 'ammeter', name: '灵敏电流计', icon: thumb('ammeter') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
              { type: 'electromagnet', name: '电磁铁', icon: thumb('electromagnet') },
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
              data-pins={ui.pins}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '电磁铁磁性强弱' : '⚡ 电磁铁磁性强弱的影响因素'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '转换法看吸针 · 磁性 ∝ N·I·μ' : RIGHT_TIP}</div>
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
              <div style={styles.manualHint}>手动模式：已改开关 / 滑片 / 匝数 / 铁芯 / 换向（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
            {step >= 1 && (
              <div style={styles.ctrlRow}>
                <span style={styles.ctrlLab}>匝数</span>
                {[TURNS_MIN, 10, 15, TURNS_MAX].map((n) => (
                  <button
                    key={n}
                    type="button"
                    data-ctrl={`turns-${n}`}
                    style={{ ...styles.ctrlBtn, ...(ui.turns === n ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                    onClick={() => setTurns(n)}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  data-ctrl="core"
                  style={{ ...styles.ctrlBtn, ...(!ui.core ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleCore}
                >
                  {ui.core ? '抽出铁芯' : '插入铁芯'}
                </button>
                <button
                  type="button"
                  data-ctrl="rev"
                  style={{ ...styles.ctrlBtn, ...(ui.rev ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleRev}
                >
                  {ui.rev ? '恢复原向' : '对调两极'}
                </button>
              </div>
            )}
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
/* 样式（全幅场景画布 + 加宽侧栏，与 OstersExperimentScene 同一套） */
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
  ctrlRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 5, marginBottom: 7 },
  ctrlLab: { fontSize: 11.5, fontWeight: 800, color: '#78909C', marginRight: 1 },
  ctrlBtn: { border: '1px solid #CFD8DC', background: '#F8FAFC', color: '#455A64', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1.3 },
  ctrlBtnCompact: { padding: '3px 6px', fontSize: 10.2 },
  ctrlOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
}
