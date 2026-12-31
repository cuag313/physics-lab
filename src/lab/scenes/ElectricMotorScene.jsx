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
import { MOTOR_TRIM, loopR, steady, scanPoints, swingAt, noCommAt } from './electricMotorModel.js'

/**
 * ElectricMotorScene — 电动机原理（电学第 11 项）
 *
 *   Tab1 📊 实验演示（暗场四步，轴截面图：N 左 S 右的磁场里一只线圈绕着中心转）：
 *     ① 认器材与结构：电池组 → 开关 → 电流表（0.6 A 档）→ 滑动变阻器 → 电动机
 *        （蹄形磁铁 N/S + 线圈 + 换向器（两个半环）+ 电刷），滑片置保护位 10 Ω，开关断开
 *     ② 通电看转动：闭合开关 → 安培力使线圈转动；每转过半圈（θ = 90° 平衡位置）
 *        换向器把线圈里的电流反向一次 ⇒ 转矩方向不变 ⇒ 连续转动；断电停转
 *     ③ 拆掉换向器对比：电流方向不变 → 转过平衡位置后转矩反向 → 线圈摆几下停在 θ = 90°
 *     ④ 改电流看转速 + 换向：滑变 10 → 5 → 2 → 0 Ω，I 0.20 → 0.38 A，n 0.27 → 1.89 r/s；
 *        只反接电源 / 只对调磁极 ⇒ 反转，两样同时改 ⇒ 转向不变
 *
 *   物理口径（electricMotorModel.js，全部由 CFG 派生）：E = CFG.VS.V、r = CFG.VS.r、
 *   R_W = CFG.MOTOR_R、R_A = CFG.AMM_R、RHEO_MAX = CFG.RHEO_MAX；
 *   反电动势 e = K·ω，稳态 K·I = T0 + B·ω，I = (E − e)/(R_W + Rr + R_A + r)，τ = K·I·|cosθ|。
 *   Tab2 引擎把电动机按 4.0 Ω 纯电阻算（堵转电流口径），两处各自自洽，见 docs/references/electricMotor/tab2.md。
 *
 *   Tab2 🔧 自己动手：共享 BuilderSVG 自由搭建台（1:1 实物），按「Tab2 开工体检」只做正名与 hint。
 */

/* ==================== 口径（全部取 CFG，不自造） ==================== */
const E = CFG.VS.V                     // 3.0 V
const rIn = CFG.VS.r                   // 0.1 Ω
const RMAX = CFG.RHEO_MAX              // 10 Ω
const AMM_R = CFG.AMM_R                // 0.01 Ω
const AMM_FS = CFG.AMM_FS              // 0.6 A
const R_W = CFG.MOTOR_R                // 4.0 Ω 线圈电阻（与 Tab2 引擎同一口径）
const K = MOTOR_TRIM.K                 // 0.12 V·s/rad
const T0 = MOTOR_TRIM.T0               // 0.02 N·m
const BV = MOTOR_TRIM.B                // 0.0022 N·m·s/rad

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const f0 = (v) => v.toFixed(0)
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const DEG = 180 / Math.PI

/* 本课 4 个工作点：滑变接入 10 / 5 / 2 / 0 Ω（全部由 steady() 算，不写死读数） */
const R_PTS = scanPoints()
const PTS = R_PTS.map((Rr) => ({ Rr, ...steady(Rr) }))
const P10 = PTS[0]
const P5 = PTS[1]
const P2 = PTS[2]
const P0 = PTS[3]

/* ==================== 时间轴 ==================== */
const DUR = [9.2, 9.8, 8.8, 11.0]
const TL0 = { P: [0.7, 2.1, 3.5, 4.9, 6.3], SUM: 7.8 }
const TL1 = { CLOSE: [0.7, 0.9], SPIN: 1.8, OFF: [7.2, 7.4] }
const TL2 = { CLOSE: [0.4, 0.6] }
const TL3 = {
  CLOSE: [0.5, 0.7], R1: 0.9,
  M1: [0.9, 1.7], R2: 1.75,
  M2: [1.9, 2.5], R3: 2.55,
  M3: [2.7, 3.25], R4: 3.3,
  REV_OPEN: [4.2, 4.4], REV: 4.35, REV_CLOSE: [4.55, 4.75],
  MAG_OPEN: [7.0, 7.2], MAG: 7.15, MAG_CLOSE: [7.35, 7.55],
  CONC: 9.0,
}

const TOP_TITLE = [
  '① 认识器材与结构：电池组 → 开关 → 电流表 → 滑动变阻器 → 电动机（磁极 + 线圈 + 换向器 + 电刷）',
  '② 通电看转动：换向器每半圈把线圈里的电流反向一次 ⇒ 线圈连续转下去',
  `③ 拆掉换向器：电流方向不变，线圈只摆到平衡位置（θ = 90°）就停住`,
  `④ 改电流看转速 + 换向：I ↑ 转速 ↑；只反接电源或只对调磁极 ⇒ 反转`,
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 通电转动' },
  { short: '③ 拆换向器' },
  { short: '④ 转速·转向' },
]
const CHIPS = [
  [`电池组 ${f2(E)} V`, `电流表 ${AMM_FS} A 档`, `滑变 0 ~ ${f0(RMAX)} Ω`, `线圈 ${f2(R_W)} Ω`, '换向器 + 电刷'],
  [`Rr = ${f1(P10.Rr)} Ω`, `I = ${f2(P10.I)} A`, `n = ${f2(P10.n)} r/s`, `e = ${f2(P10.e)} V`],
  ['换向器：已拆', `Rr = ${f1(P10.Rr)} Ω`, `I = ${f2(E / loopR(P10.Rr))} A`, 'θ → 90°'],
  [`Rr 10 → 0 Ω`, `I ${f2(P10.I)} → ${f2(P0.I)} A`, `n ${f2(P10.n)} → ${f2(P0.n)} r/s`, '转向可换'],
]
const EL_NAMES = ['电池组', '开关', '电流表（0.6 A 档）', '滑动变阻器', '电动机']

/** 顶部数据条：②③④ 随实时状态变（断电必须立刻显示 0，不留静态读数） */
function chipsOf(step, ui) {
  if (step === 1) {
    return [
      ui.on ? '● 通路' : '○ 断路',
      `Rr = ${f1(ui.Rr)} Ω`,
      ui.on ? `I = ${f2(ui.I)} A` : 'I = 0',
      ui.on ? `n = ${f2(Math.abs(ui.n))} r/s` : '不转',
      ui.on ? `e = ${f2(ui.e)} V` : 'e = 0',
    ]
  }
  if (step === 2) {
    return [
      '换向器：已拆',
      `θ = ${f0(Math.abs(ui.th) * DEG)}°`,
      ui.on ? `I = ${f2(ui.I)} A` : '开关断开',
      ui.on ? `n = ${f2(ui.n)} r/s` : '不转',
    ]
  }
  if (step === 3) {
    const out = [
      `Rr = ${f1(ui.Rr)} Ω`,
      ui.on ? `I = ${f2(ui.I)} A` : 'I = 0',
      ui.on ? `n = ${f2(Math.abs(ui.n))} r/s` : '不转',
    ]
    out.push(ui.rev ? '电源：已反接' : '电源：正接')
    out.push(ui.swapMag ? '磁极：S 左 N 右' : '磁极：N 左 S 右')
    return out
  }
  return CHIPS[step]
}

const STEP_CANVAS = [
  [
    '回路：电池组 → 开关 → 电流表（0.6 A 档）→ 滑动变阻器 → 电动机，串联',
    '电动机 = 蹄形磁铁（N 左 S 右）+ 线圈 + 换向器（两个半环）+ 电刷（A、B）',
    '磁感线由 N 极指向 S 极（向右）；线圈是转子，绕圆心转动',
    '滑片先放在最右端 B（接入 10 Ω）：电流最小，保护电表',
  ],
  [
    `闭合开关：I = (E − e)/(R_W + Rr + R_A + r)，稳态 I = ${f2(P10.I)} A、n = ${f2(P10.n)} r/s`,
    '线圈两边电流方向相反（一边 ⊙ 穿出纸面、一边 ⊗ 穿入），受安培力方向相反 → 转动',
    '转过半圈到平衡位置（θ = 90°）：换向器两个半环与电刷交换接触，**电流反向**',
    '电流反向 ⇒ 受力方向跟着反向 ⇒ 转矩方向不变，线圈一圈圈连续转下去',
    '断开开关：I = 0、e = 0，转了几圈后停下',
  ],
  [
    '拆掉换向器：线圈两点直接接电刷，电流方向不再改变',
    '线圈转过 90° 前：安培力使它加速；越过 90° 后：安培力方向不变，反而阻碍它转',
    '于是线圈在平衡位置附近来回摆几下，最终**停在 θ = 90°**（线圈平面 ⊥ 磁感线）',
    '结论：没有换向器，通电线圈只能摆到平衡位置 —— 换向器是电动机能连续转的关键',
  ],
  [
    `滑片往左移：Rr 10 → 5 → 2 → 0 Ω，I ${f2(P10.I)} → ${f2(P5.I)} → ${f2(P2.I)} → ${f2(P0.I)} A`,
    `转速跟着变快：n ${f2(P10.n)} → ${f2(P5.n)} → ${f2(P2.n)} → ${f2(P0.n)} r/s（电流↑ 转矩↑ 转速↑）`,
    '断开后把电源两极对调：电流方向反了 ⇒ 线圈反转（转速大小不变）',
    '再同时把磁极对调：电流方向、磁场方向都反 ⇒ 转向又回到原来的方向',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '认识**电动机**：通电线圈在磁场里受力转动；理解**换向器**为什么必须有，知道**转向**和**转速**由什么决定。',
  principle: [
    '**① 电动机原理**：通电线圈在磁场里受安培力（`F = BIL`）而转动 —— **电能 → 机械能**。',
    '**② 平衡位置**：线圈平面与磁感线垂直（θ = 90°）时，两边受力在同一直线上，转矩为零。',
    '**③ 换向器**：两个半环 + 两片电刷。线圈每转过半圈，它就把线圈里的**电流反向**一次，转矩方向不变 ⇒ 连续转动。',
    '**④ 转向与转速**：只反接电源或只对调磁极 ⇒ **反转**；电流越大 ⇒ 转矩越大 ⇒ **转速越快**。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${rIn} Ω）、开关、电流表（**${AMM_FS} A 档**）、滑动变阻器（0 ~ ${f0(RMAX)} Ω）、**小电动机**（蹄形磁铁 + 线圈 + 换向器 + 电刷）、导线。`,
    '**② Tab2（自己动手）**：电动机、电池组、开关、电流表、电压表、滑动变阻器 —— 自己接线搭出同样一台电动机。',
    `**③ 线圈电阻**：R_W = ${f2(R_W)} Ω（与 Tab2 引擎 CFG.MOTOR_R 同一口径）。`,
    `**④ 滑片起点**：闭合开关前滑片置最右端 B（接入 ${f0(RMAX)} Ω），电流最小，保护电表。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 5 件器材 —— **电池组 → 开关 → 电流表 → 滑动变阻器 → 电动机**。',
      '看清构造：蹄形磁铁 N 左 S 右；线圈（转子）夹在两极之间；下方是换向器两个半环和两片电刷。',
      '磁感线由 N 极指向 S 极（向右）；滑片先放到**最右端 B**（接入 10 Ω），开关断开。',
      '电流表接 **0.6 A 柱**：本课电流 0.20 ~ 0.38 A，不会打表。',
    ],
    [
      '点「▶ 演示」：闭合开关，线圈通电，受安培力转起来。',
      `读稳态：I ≈ **${f2(P10.I)} A**、n ≈ **${f2(P10.n)} r/s**、反电动势 e ≈ ${f2(P10.e)} V。`,
      '盯住平衡位置 θ = 90°：换向器半环与电刷交换接触 → 线圈里的**电流反向** → 转矩方向不变。',
      '断电：线圈停转 —— 电动机靠通电才能转。',
    ],
    [
      '点「拆掉换向器」（或本步自动已拆）：线圈两端直接接电刷，电流方向不变。',
      '闭合开关：线圈转过 90° 前被安培力推着加速，越过 90° 后安培力反而阻碍它 → 减速、摆回。',
      '来回摆几下后**停在平衡位置 θ = 90°**（线圈平面与磁感线垂直，转矩为零）。',
      '结论：**换向器的作用** —— 每半圈把线圈中的电流反向，使线圈能连续转动。',
    ],
    [
      `滑片左移：Rr 10 → 5 → 2 → 0 Ω，I **${f2(P10.I)} → ${f2(P0.I)} A**，n **${f2(P10.n)} → ${f2(P0.n)} r/s** —— 电流越大转速越快。`,
      '断开后把**电源两极对调**（反接）再闭合：线圈**反转**，转速大小不变。',
      '再同时把**磁极对调**（N 右 S 左）：转向又回到原来的方向。',
      '数据表记下 4 组 Rr–I–n；结论：只改电流方向或磁场方向之一 ⇒ 反转，两者同改 ⇒ 不变。',
    ],
  ],
  notes: [
    [
      '连、拆电路时开关必须**断开**；滑片先置**阻值最大处**（最右端 B）再闭合。',
      `电流表接 **${AMM_FS} A 柱**、串联在干路：电流最大 ${f2(P0.I)} A，0.6 A 柱够用。`,
      '⚠ 线圈电阻只有 4.0 Ω，**必须串滑变限流**，否则电流过大、线圈发热。',
    ],
    [
      '通电时间要短：线圈发热后电阻变大，电流和转速读数会漂。',
      '观察「换向」要盯住线圈转到**竖直**（θ = 90°）的那一瞬：半环刚好和电刷错开。',
      '🔎 断电后线圈靠惯性还能转一点就停：安培力消失，摩擦很快把动能耗掉。',
    ],
    [
      '摆动时线圈被安培力推着往返回摆，不要用手去拨 —— 那是真实的受力结果。',
      '平衡位置判断：线圈平面与**磁感线垂直**（θ = 90°），此时两边受力共线、转矩为零。',
      '易错：以为线圈在平衡位置「受力为零」—— 错，是**转矩为零**，受力仍在。',
    ],
    [
      '换向要**先断开开关**，再对调电源两极或磁极，不能带电拆线。',
      '只反接电源或只对调磁极 ⇒ **反转**；两样同时改 ⇒ 转向**不变**（别只改一半就说「没变化」）。',
      '易错：以为「电流越大转速越大」是因为电阻变小 —— 是**电流（转矩）**变大，转速跟着变快。',
    ],
  ],
  conclusion: [
    '电动机 = **磁极 + 线圈（转子）+ 换向器 + 电刷**；通电线圈在磁场里受力转动，**电能 → 机械能**。',
    `通电线圈持续转动：换向器每半圈**换向一次**；本课 I ≈ ${f2(P10.I)} A、n ≈ ${f2(P10.n)} r/s、e ≈ ${f2(P10.e)} V。`,
    '拆掉换向器：电流方向不变 → 转过 90° 后转矩反向 → 线圈**停在平衡位置**（θ = 90°）。',
    `**电流越大转速越快**：I ${f2(P10.I)} → ${f2(P0.I)} A，n ${f2(P10.n)} → ${f2(P0.n)} r/s；只改电流方向或磁场方向之一 ⇒ **反转**。`,
  ],
  primaryIdle: ['▶ 演示：认识器材与结构', '▶ 演示：通电看转动', '▶ 演示：拆掉换向器对比', '▶ 演示：改电流看转速 + 换向'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：E = ${f2(E)} V、r = ${rIn} Ω、滑变 0 ~ ${f0(RMAX)} Ω、电流表内阻 ${AMM_R} Ω、线圈电阻 R_W = ${f2(R_W)} Ω（CFG.VS / CFG.RHEO_MAX / CFG.AMM_R / CFG.MOTOR_R）；电机常数 K = ${K} V·s/rad、T0 = ${T0} N·m、B = ${BV} N·m·s/rad。e = K·ω，稳定时 K·I = T0 + B·ω，I = (E − e)/(R_W + Rr + R_A + r)：Rr = 10 / 5 / 2 / 0 Ω → I = ${PTS.map((p) => f2(p.I)).join(' / ')} A，n = ${PTS.map((p) => f2(p.n)).join(' / ')} r/s。无换向器时 τ = K·I·cosθ，θ(t) = 90°·[1 − e^(−t/τd)(cos ωd·t + a·sin ωd·t)]（ωd = ${MOTOR_TRIM.OSC_W} rad/s、τd = ${MOTOR_TRIM.OSC_TAU} s），最终停在 θ = 90°。画布上可点开关通断、点电池对调两极、拖滑片改电流；面板下方按钮可拆 / 装换向器、对调电源、对调磁极（点「▶ 演示」或切换步骤恢复自动演示）。`
const FOOT_COMPACT = `口径：E = ${f2(E)} V、R_W = ${f2(R_W)} Ω、滑变 0 ~ ${f0(RMAX)} Ω。e = K·ω；Rr 10 → 0 Ω：I ${f2(P10.I)} → ${f2(P0.I)} A，n ${f2(P10.n)} → ${f2(P0.n)} r/s。拆换向器 → 停在 θ = 90°；只反接电源或只对调磁极 ⇒ 反转。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版九年级全一册 · 第二十章 电与磁 · 第 4 节 电动机'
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
 * 下横线 电池组 → 电动机两条引线（电刷）→ 开关；电动机（轴截面图）浮在回路中央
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
  const pMin = bxL + 6 * s
  const pMax = bxR - 6 * s
  /* 电动机（轴截面图）：浮在回路中央 —— N 极块 | 转子圆 | S 极块，下方换向器 + 电刷 */
  const topLim = yBoxBot + 24 * s
  const rotorR = 54 * s
  const rc = 16 * s
  const gapRC = 11 * s
  const cyR = topLim + rotorR + 8 * s
  const cyC = cyR + rotorR + gapRC + rc
  const gapP = 12 * s
  const poleW = 24 * s
  const poleH = rotorR * 1.84
  const leadOff = rc + 2.3 * s
  const leadL = cx - leadOff
  const leadR = cx + leadOff
  const labY = cyC + rc + 12 * s
  const mLeft = cx - (rotorR + gapP + poleW)
  const mRight = cx + rotorR + gapP + poleW
  return {
    loopW, loopH, s, cx, xL, xR, yT, yB, midY, RW, bxL, bxR, boxH, yBoxTop, yBox, yBoxBot, jog,
    hMet, hBat, hSw, battX, swX, pMin, pMax,
    rotorR, rc, gapRC, cyR, cyC, gapP, poleW, poleH, leadL, leadR, labY, mLeft, mRight,
  }
}

/** 电流路径 A：电源 + → 沿下边 → 左引线 → 电刷 A（进电动机）；B：电刷 B 出 → 右引线 → 开关 → 电流表 ↑ → 滑变 ← → 回电源 */
function flowLong(LG, ax) {
  const { xL, xR, yT, yB, midY, hMet, hSw, swX, bxL, bxR, jog, yBoxTop, yBox, leadR, cyC } = LG
  return [
    { x: leadR, y: cyC }, { x: leadR, y: yB },
    { x: swX - hSw, y: yB }, { x: swX + hSw, y: yB },
    { x: xR, y: yB }, { x: xR, y: midY + hMet }, { x: xR, y: midY - hMet }, { x: xR, y: yT },
    { x: bxR, y: yT }, { x: ax, y: yT }, { x: ax, y: yBoxTop + 1.0 }, { x: ax, y: yBox },
    { x: bxL, y: yBox }, { x: jog, y: yBox }, { x: jog, y: yT }, { x: xL, y: yT },
    { x: xL, y: yB }, { x: LG.battX - LG.hBat, y: yB },
  ]
}
function flowShort(LG) {
  const { battX, hBat, yB, leadL, cyC } = LG
  return [{ x: battX + hBat, y: yB }, { x: leadL, y: yB }, { x: leadL, y: cyC }]
}

/* ==================== 状态机 ==================== */
/** 滑片位置 r（1 = 最右 B、接入 RMAX；0 = 最左 A、接入 0） */
function slider3(t) {
  const seg = (a, b, v0, v1) => v0 + (v1 - v0) * smooth((t - a) / (b - a))
  if (t <= TL3.M1[0]) return 1
  if (t < TL3.M1[1]) return seg(TL3.M1[0], TL3.M1[1], 1, 0.5)
  if (t <= TL3.M2[0]) return 0.5
  if (t < TL3.M2[1]) return seg(TL3.M2[0], TL3.M2[1], 0.5, 0.2)
  if (t <= TL3.M3[0]) return 0.2
  if (t < TL3.M3[1]) return seg(TL3.M3[0], TL3.M3[1], 0.2, 0)
  return 0
}
function lever3(t) {
  const up = (a, b) => clamp01((t - a) / (b - a))
  const dn = (a, b) => 1 - clamp01((t - a) / (b - a))
  if (t < TL3.CLOSE[0]) return 0
  if (t < TL3.CLOSE[1]) return up(TL3.CLOSE[0], TL3.CLOSE[1])
  if (t < TL3.REV_OPEN[0]) return 1
  if (t < TL3.REV_OPEN[1]) return dn(TL3.REV_OPEN[0], TL3.REV_OPEN[1])
  if (t < TL3.REV_CLOSE[0]) return 0
  if (t < TL3.REV_CLOSE[1]) return up(TL3.REV_CLOSE[0], TL3.REV_CLOSE[1])
  if (t < TL3.MAG_OPEN[0]) return 1
  if (t < TL3.MAG_OPEN[1]) return dn(TL3.MAG_OPEN[0], TL3.MAG_OPEN[1])
  if (t < TL3.MAG_CLOSE[0]) return 0
  if (t < TL3.MAG_CLOSE[1]) return up(TL3.MAG_CLOSE[0], TL3.MAG_CLOSE[1])
  return 1
}

function stateOf(step, t, user) {
  let lever = 0
  if (step === 1) {
    lever = user.sw !== null ? (user.sw ? 1 : 0)
      : t < TL1.OFF[0] ? clamp01((t - TL1.CLOSE[0]) / (TL1.CLOSE[1] - TL1.CLOSE[0]))
        : clamp01(1 - (t - TL1.OFF[0]) / (TL1.OFF[1] - TL1.OFF[0]))
  } else if (step === 2) {
    lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL2.CLOSE[0]) / (TL2.CLOSE[1] - TL2.CLOSE[0]))
  } else if (step === 3) {
    lever = user.sw !== null ? (user.sw ? 1 : 0) : lever3(t)
  }
  const on = lever >= 0.999
  const comm = user.comm !== null ? !!user.comm : step !== 2
  const rev = user.rev !== null ? !!user.rev : (step === 3 && t >= TL3.REV)
  const swapMag = user.swapMag !== null ? !!user.swapMag : (step === 3 && t >= TL3.MAG)
  const r = user.r !== null ? clamp01(user.r) : (step === 3 ? slider3(t) : 1)
  const Rr = r * RMAX
  const st = steady(Rr)
  /* 转向符号：+1 = 逆时针（俯视纸面）；只反接电源或只对调磁极 → 反转；同时改 → 不变 */
  const dir = (rev ? -1 : 1) * (swapMag ? -1 : 1)
  const th = user.th
  let I, e, n, swingDone
  if (comm) {
    I = on ? st.I : 0
    e = on ? st.e : 0
    n = on ? dir * st.n : 0
    swingDone = true
  } else {
    const o = noCommAt(on ? user.oscT : 0, Rr)
    I = on ? o.I : 0
    e = on ? o.e : 0
    n = on ? o.n : 0
    swingDone = o.done
  }
  /* 线圈端 P（θ 处）的电流符号：+1 ⊙ 穿出纸面，−1 ⊗ 穿入纸面，0 断电 */
  const sP = on ? dir * (comm ? (Math.cos(th) >= 0 ? 1 : -1) : 1) : 0
  return {
    lever, on, comm, rev, swapMag, r, Rr, dir, th, I, e, n, sP, swingDone,
    stall: comm && on && st.stall,
    manual: user.sw !== null || user.r !== null || user.comm !== null || user.rev !== null || user.swapMag !== null,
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

function sliderText(r, Rr) {
  if (r >= 0.985) return `滑片在最右端 B（接入 ${f0(RMAX)} Ω，保护位）`
  if (r <= 0.015) return `滑片在最左端 A（接入 0 Ω）`
  return `滑片在途中 · Rr = ${f1(Rr)} Ω`
}

/* ==================== 电动机（轴截面图） ==================== */
const COL_OUT = '#FF8A65'   // ⊙ 电流穿出纸面
const COL_IN = '#4FC3F7'    // ⊗ 电流穿入纸面

/** 线圈端点的电流符号：+1 ⊙ / −1 ⊗ / 0 断电（灰圈） */
function drawEndSymbol(ctx, x, y, sgn, rEnd, s, on) {
  const col = sgn > 0 ? COL_OUT : COL_IN
  /* 端点小圆盘 */
  ctx.beginPath(); ctx.arc(x, y, rEnd, 0, Math.PI * 2)
  ctx.fillStyle = '#08172B'; ctx.fill()
  ctx.strokeStyle = on ? hexA(col, 0.9) : '#78909C'
  ctx.lineWidth = 1.5 * s; ctx.stroke()
  if (!on || sgn === 0) return
  /* 外圈 + 点 / 叉 */
  ctx.save()
  ctx.strokeStyle = col; ctx.fillStyle = col
  ctx.lineWidth = 1.25 * s
  const rr0 = rEnd * 0.72
  ctx.beginPath(); ctx.arc(x, y, rr0, 0, Math.PI * 2); ctx.stroke()
  if (sgn > 0) {
    ctx.beginPath(); ctx.arc(x, y, rEnd * 0.30, 0, Math.PI * 2); ctx.fill()
  } else {
    const d = rr0 * 0.70
    ctx.beginPath()
    ctx.moveTo(x - d, y - d); ctx.lineTo(x + d, y + d)
    ctx.moveTo(x + d, y - d); ctx.lineTo(x - d, y + d)
    ctx.stroke()
  }
  ctx.restore()
}

/** 电动机轴截面：N/S 磁极 + 磁感线 + 转子线圈（两端 ⊙/⊗）+ 安培力 F + 换向器 + 电刷 */
function drawMotorStage(ctx, LG, ui, clock, showLabels, flash) {
  const { s, cx, cyR, cyC, rotorR, rc, gapP, poleW, poleH, cyR: c0, labY } = LG
  void c0
  const on = ui.on
  const th = ui.th
  const alpha = -th                                  // 画布角（屏幕顺时针为正）
  const cosA = Math.cos(alpha), sinA = Math.sin(alpha)

  /* ---- 磁场：N → S（背景层） ---- */
  const bRight = !ui.swapMag
  const fx0 = cx - rotorR - gapP + 1 * s
  const fx1 = cx + rotorR + gapP - 1 * s
  ctx.save()
  ctx.strokeStyle = 'rgba(167,139,250,0.46)'; ctx.lineWidth = 1.0 * s
  ctx.setLineDash([3.2 * s, 2.6 * s])
  for (const k of [-0.74, -0.5, -0.25, 0.25, 0.5, 0.74]) {
    const yy = cyR + k * rotorR
    ctx.beginPath(); ctx.moveTo(fx0, yy); ctx.lineTo(fx1, yy); ctx.stroke()
  }
  ctx.setLineDash([])
  for (const k of [-0.62, -0.25, 0.25, 0.62]) {
    const yy = cyR + k * rotorR
    arrowAt(ctx, bRight ? fx1 - 2.6 * s : fx0 + 2.6 * s, yy, bRight ? 0 : Math.PI, '#A78BFA', 2.5 * s)
  }
  ctx.restore()

  /* ---- 磁极块 ---- */
  const drawPole = (x, isN) => {
    rr(ctx, x, cyR - poleH / 2, poleW, poleH, 4 * s)
    const g = ctx.createLinearGradient(x, cyR - poleH / 2, x + poleW, cyR + poleH / 2)
    g.addColorStop(0, isN ? '#EF5350' : '#42A5F5')
    g.addColorStop(1, isN ? '#B71C1C' : '#0D47A1')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = isN ? '#FFCDD2' : '#BBDEFB'; ctx.lineWidth = 1.0 * s; ctx.stroke()
    txt(ctx, isN ? 'N' : 'S', x + poleW / 2, cyR + 0.5, { color: '#FFFFFF', fs: 20 * s, weight: 900, align: 'center' })
  }
  drawPole(cx - rotorR - gapP - poleW, !ui.swapMag)
  drawPole(cx + rotorR + gapP, ui.swapMag)

  /* ---- 转子：圆盘 + 直径线圈 + 两端电流符号 ---- */
  ctx.save()
  ctx.beginPath(); ctx.arc(cx, cyR, rotorR, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(12,24,46,0.72)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.2 * s; ctx.stroke()
  ctx.restore()

  const px = cx + rotorR * cosA, py = cyR + rotorR * sinA
  const qx = cx - rotorR * cosA, qy = cyR - rotorR * sinA
  const rEnd = 10.6 * s

  /* 安培力（画在线圈杆之下，端点圆盘盖住起点）
     口径：F = I·L × B —— B 沿 x（N → S）、电流沿 z（⊙ 穿出纸面 / ⊗ 穿入纸面），
     所以每个端点受力恒为竖直：⊙ 端受向上的力、⊗ 端受向下的力（与转角 θ 无关）；
     转矩 τ = F·R·cosθ → 过平衡位置（θ = 90°）为零。反接电源 / 对调磁极 ⇒ 符号翻转。 */
  if (on && ui.sP !== 0) {
    const Lf = (10 + 5 * Math.min(1, ui.I / P0.I)) * s
    for (const [ex, ey, sg] of [[px, py, ui.sP], [qx, qy, -ui.sP]]) {
      const ux = 0, uy = -sg                       // 画布 y 向下：sg = +1 ⇒ 向上
      const x0 = ex + ux * (rEnd + 1.5 * s), y0 = ey + uy * (rEnd + 1.5 * s)
      const x1 = ex + ux * (rEnd + Lf), y1 = ey + uy * (rEnd + Lf)
      ctx.save()
      ctx.strokeStyle = '#FFD54F'; ctx.lineWidth = 2.2 * s; ctx.lineCap = 'round'
      ctx.shadowColor = 'rgba(255,213,79,0.7)'; ctx.shadowBlur = 5
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke()
      ctx.restore()
      arrowAt(ctx, x1 + ux * 2 * s, y1 + uy * 2 * s, Math.atan2(uy, ux), '#FFD54F', 3.6 * s)
      txt(ctx, 'F', x1 + ux * 6.4 * s + (ux === 0 ? 6.0 * s : 0), y1 + uy * 6.4 * s, { color: '#FFE082', fs: 7.4 * s, weight: 900, align: 'center' })
    }
  }

  /* 线圈（直径杆） */
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = on ? '#E0E7EF' : '#90A4AE'
  ctx.lineWidth = 4.4 * s
  if (on) { ctx.shadowColor = 'rgba(224,231,239,0.45)'; ctx.shadowBlur = 5 }
  ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(qx, qy); ctx.stroke()
  ctx.restore()

  drawEndSymbol(ctx, px, py, ui.sP, rEnd, s, on)
  drawEndSymbol(ctx, qx, qy, -ui.sP, rEnd, s, on)

  /* 轴心 */
  ctx.beginPath(); ctx.arc(cx, cyR, 3.0 * s, 0, Math.PI * 2)
  ctx.fillStyle = '#B0BEC5'; ctx.fill()
  ctx.strokeStyle = '#455A64'; ctx.lineWidth = 0.8 * s; ctx.stroke()

  /* ③ 无换向器：平衡位置的竖直虚线（θ = 90° 时线圈平面 ⊥ 磁感线） */
  if (!ui.comm) {
    ctx.save()
    ctx.strokeStyle = hexA('#80CBC4', 0.55); ctx.lineWidth = 1.1 * s; ctx.setLineDash([3.4 * s, 3.0 * s])
    ctx.beginPath(); ctx.moveTo(cx, cyR - rotorR - 2 * s); ctx.lineTo(cx, cyR + rotorR + 2 * s); ctx.stroke()
    ctx.restore()
  }

  /* ---- 换向器 + 电刷 ---- */
  if (ui.comm) {
    ctx.beginPath(); ctx.arc(cx, cyC, rc, 0, Math.PI * 2); ctx.fillStyle = '#0B1A30'; ctx.fill()
    /* 两个半环：分缝在 gap1 = 90° − θ（θ = 90° 时正对左右两片电刷 → 换向） */
    const gap1 = Math.PI / 2 - th
    ctx.save()
    ctx.lineWidth = 4.6 * s; ctx.lineCap = 'butt'
    const g = 0.11
    ctx.strokeStyle = COL_OUT
    ctx.beginPath(); ctx.arc(cx, cyC, rc - 2.3 * s, gap1 + g, gap1 + Math.PI - g); ctx.stroke()
    ctx.strokeStyle = COL_IN
    ctx.beginPath(); ctx.arc(cx, cyC, rc - 2.3 * s, gap1 + Math.PI + g, gap1 + 2 * Math.PI - g); ctx.stroke()
    ctx.restore()
  } else {
    ctx.save()
    ctx.beginPath(); ctx.arc(cx, cyC, rc, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(11,26,48,0.55)'; ctx.fill()
    ctx.setLineDash([3.2 * s, 2.6 * s]); ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.4 * s; ctx.stroke()
    ctx.restore()
  }
  /* 电刷（左右两片，固定不动） */
  for (const sx of [-1, 1]) {
    const bx = cx + sx * (rc + 2.3 * s)
    rr(ctx, bx - 2.3 * s, cyC - 5.2 * s, 4.6 * s, 10.4 * s, 1.4 * s)
    ctx.fillStyle = '#B0BEC5'; ctx.fill()
    ctx.strokeStyle = '#546E7A'; ctx.lineWidth = 0.9 * s; ctx.stroke()
  }

  /* ---- 标注 ---- */
  if (showLabels) {
    txt(ctx, '线圈（转子）', cx, cyR - rotorR - 9 * s, { color: '#FFE082', fs: 7.2 * s, weight: 900, align: 'center' })
    txt(ctx, '电刷 A', LG.leadL - 4.6 * s, cyC - 9.5 * s, { color: '#B0BEC5', fs: 6.6 * s, weight: 800, align: 'right' })
    txt(ctx, '电刷 B', LG.leadR + 4.6 * s, cyC - 9.5 * s, { color: '#B0BEC5', fs: 6.6 * s, weight: 800, align: 'left' })
  }
  txt(ctx, ui.comm ? '换向器（两个半环）' : '换向器已拆！', cx, labY, {
    color: ui.comm ? '#FFD54F' : '#FFB74D', fs: 7.0 * s, weight: 900, align: 'center',
  })

  /* 换向瞬间的提示牌 */
  if (flash >= 0 && flash < 0.65 && ui.comm && on) {
    const a = Math.max(0, 1 - flash / 0.65)
    const msg = '换向器换向：电流反向！'
    ctx.save()
    ctx.font = `900 ${7.4 * s}px ${FONT}`
    const tw = ctx.measureText(msg).width + 14
    ctx.restore()
    const bx = cx - tw / 2, by = cyR - rotorR - 24 * s
    rr(ctx, bx, by, tw, 15 * s, 7)
    ctx.fillStyle = hexA('#FFB300', 0.22 + 0.3 * a); ctx.fill()
    ctx.strokeStyle = hexA('#FFD54F', 0.65 + 0.3 * a); ctx.lineWidth = 1.1; ctx.stroke()
    txt(ctx, msg, cx, by + 7.6 * s, { color: '#FFE082', fs: 7.4 * s, weight: 900, align: 'center' })
  }
}

/* ① 认器材：高亮框（电池组 → 开关 → 电流表 → 滑变 → 电动机），每件一个独立框 */
function hlBox(LG, i) {
  const { s, yB, yT, midY, xR, bxL, RW, yBoxBot, battX, swX, hBat, hSw, hMet, mLeft, mRight, cyR, poleH, labY } = LG
  if (i === 0) return { rect: [battX - hBat - 10 * s, yB - 16 * s, (hBat + 10 * s) * 2, 40 * s] }
  if (i === 1) return { rect: [swX - hSw - 8 * s, yB - 26 * s, (hSw + 8 * s) * 2, 50 * s] }
  if (i === 2) return { circ: [xR, midY, hMet + 9 * s] }
  if (i === 3) return { rect: [bxL - 9 * s, yT - 8 * s, RW + 18 * s, yBoxBot - yT + 18 * s] }
  const top = cyR - poleH / 2 - 8 * s
  return { rect: [mLeft - 9 * s, top, (mRight - mLeft) + 18 * s, labY + 9 * s - top] }
}

/* ==================== 舞台：电路回路 + 电动机 ==================== */
function drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx, flash) {
  const { s, loopW, cx, xL, xR, yT, yB, midY, bxR, jog, hMet, hBat, hSw, battX, swX } = LG
  const on = ui.on
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const ink = on ? '#E6EEF5' : '#90A4AE'
  const lw = 2.0 + 0.9 * s
  const ax = LG.pMin + ui.r * (LG.pMax - LG.pMin)
  const sgn = ui.dir

  /* 导线 */
  ctx.save()
  ctx.strokeStyle = wireOn; ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(LG.leadL, yB)
  ctx.moveTo(LG.leadL, yB); ctx.lineTo(LG.leadL, LG.cyC)
  ctx.moveTo(LG.leadR, yB); ctx.lineTo(LG.leadR, LG.cyC)
  ctx.moveTo(LG.leadR, yB); ctx.lineTo(swX - hSw, yB)
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB)
  ctx.moveTo(xR, yB); ctx.lineTo(xR, midY + hMet)
  ctx.moveTo(xR, midY - hMet); ctx.lineTo(xR, yT)
  ctx.moveTo(xR, yT); ctx.lineTo(bxR, yT)
  ctx.moveTo(xL, yT); ctx.lineTo(jog, yT); ctx.lineTo(jog, LG.yBox); ctx.lineTo(LG.bxL, LG.yBox)
  ctx.moveTo(xL, yT); ctx.lineTo(xL, yB)
  ctx.stroke()
  ctx.restore()

  /* 电流方向箭头（红）：反接电源后整圈反向 */
  if (on) {
    const ac = '#FF8A80'
    const sz = 3.4
    const R_ = sgn > 0 ? 'r' : 'l'
    const Rv = sgn > 0 ? 'u' : 'd'
    const T_ = sgn > 0 ? 'l' : 'r'
    const Lv = sgn > 0 ? 'd' : 'u'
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
    const long = flowLong(LG, ax)
    const short = flowShort(LG)
    dotsAlong(ctx, long, { gap: 23, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95, rev: sgn < 0 })
    dotsAlong(ctx, short, { gap: 23, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95, rev: sgn < 0 })
    dotsAlong(ctx, long, { gap: 29, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: sgn > 0 })
    dotsAlong(ctx, short, { gap: 29, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: sgn > 0 })
  }

  /* 电流表（右竖边，串联；本课接 0.6 A 档）：标注带底牌，压在导线上也不糊 */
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
  badge(`电流表 ${AMM_FS} A 档`, midY - hMet - 11 * s, 7.0 * s, '#90A4AE')
  badge(`I = ${f2(ui.I)} A`, midY + hMet + 14 * s, 9.2 * s, on ? '#7DD3FC' : '#607D8B', MONO)

  /* 电动机（回路中央） */
  drawMotorStage(ctx, LG, ui, clock, hlIdx === 4, flash)

  /* 电池组 + 开关（底边） */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink, flip: ui.rev })
  txt(ctx, `电池组 ${f2(E)} V`, battX, yB + 16 * s, { color: on ? '#CFD8DC' : '#90A4AE', fs: fitFs(ctx, `电池组 ${f2(E)} V`, 7.6 * s, loopW * 0.24), weight: 800, align: 'center' })
  txt(ctx, ui.rev ? '（已反接：电流反向）' : '（点电池可对调两极）', battX, yB + 27 * s, { color: ui.rev ? '#FFB74D' : '#78909C', fs: 6.8 * s, weight: 700, align: 'center' })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#81C784' : '#B0BEC5')
  txt(ctx, ui.on ? '开关（闭合）' : '开关（断开）', swX, yB + 16 * s, { color: on ? '#A5D6A7' : '#90A4AE', fs: 7.6 * s, weight: 800, align: 'center' })
  txt(ctx, '（点开关可通断）', swX, yB + 27 * s, { color: '#78909C', fs: 6.8 * s, weight: 700, align: 'center' })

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
  const x = G.cx - 6 - w / 2
  const y = G.stageBot - 26
  rr(ctx, x, y, w, 24, 12)
  ctx.fillStyle = hexA(col, 0.2); ctx.fill()
  ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, G.cx - 6, y + 12.5, { color: col, fs: fitFs(ctx, text, 9.4, w - 20), weight: 900, align: 'center' })
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', purple = '#C4B5FD', grey = '#78909C', green = '#81C784'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['电源', `${f2(E)} V`, gold], ['电流表', `${AMM_FS} A 档`, blue], ['线圈电阻', `${f2(R_W)} Ω`, purple]],
      status: k >= 5 ? '✓ 5 件器材认全：滑片在保护位、开关断开' : `○ 认识器材与结构（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    let status
    if (!ui.on) status = '○ 断开：I = 0，线圈不受安培力、不转'
    else if (t < TL1.SPIN) status = '● 刚合闸：电流建立，安培力使线圈转起来'
    else status = '● 通电：换向器每半圈换向一次 → 线圈连续转动'
    return {
      tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['转速 n', `${f2(Math.abs(ui.n))} r/s`, ui.on ? green : grey], ['反电动势 e', `${f2(ui.e)} V`, ui.on ? purple : grey]],
      status,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 2) {
    const deg = Math.abs(ui.th) * DEG
    let status
    if (!ui.on) status = '○ 开关断开：先看换向器已被拆掉'
    else if (ui.swingDone) status = `● 停在平衡位置 θ ≈ ${f0(deg)}°：转矩为零，转不过去`
    else status = `● 摆动中：θ = ${f0(deg)}°（越过 90° 后转矩反向）`
    return {
      tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['转角 θ', `${f0(deg)}°`, ui.on ? purple : grey], ['转速 n', `${f2(ui.n)} r/s`, ui.on ? green : grey]],
      status,
      col: !ui.on ? '#90A4AE' : ui.swingDone ? '#FFB74D' : '#66BB6A',
    }
  }
  const dirTxt = ui.on ? (ui.dir > 0 ? '↺ 逆时针' : '↻ 顺时针') : '—'
  let status
  if (t >= TL3.CONC) status = '电流越大转速越快；只改电流方向或磁场方向之一 ⇒ 反转'
  else if (ui.rev && ui.swapMag) status = '● 电源反接 + 磁极对调 ⇒ 转向恢复原方向'
  else if (ui.rev) status = '● 电源两极对调 ⇒ 转向反转（转速大小不变）'
  else status = '● 滑片左移：Rr ↓ I ↑ ⇒ 转速 ↑'
  return {
    tiles: [['电流 I', `${f2(ui.I)} A`, ui.on ? blue : grey], ['转速 n', `${f2(Math.abs(ui.n))} r/s`, ui.on ? green : grey], ['转向', dirTxt, ui.on ? gold : grey]],
    status,
    col: t >= TL3.CONC ? '#66BB6A' : '#FFD54F',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  const T = '电动机原理'
  txt(ctx, T, x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, T, 11.0, w - 78), weight: 900 })
  const sub = [
    '认识器材与结构：磁极 + 线圈 + 换向器 + 电刷',
    '通电看转动：换向器每半圈换向一次',
    '拆掉换向器：线圈停在平衡位置 θ = 90°',
    '改电流看转速 + 换向：电流↑ 转速↑',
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
      { t: '回路：电池组 → 开关 → 电流表 → 滑变 → 电动机', col: '#CFD8DC' },
      { t: '左手定则：F = B·I·L ⇒ 线圈两边受力方向相反 → 转动', col: '#FFD54F' },
      { t: '换向器 = 两个半环 + 两片电刷：每半圈换向一次', col: '#7DD3FC' },
      { t: '⊙ 电流穿出纸面　⊗ 电流穿入纸面', col: '#C4B5FD' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '断开开关：I = 0 ⇒ F = 0，线圈不受安培力', col: '#CFD8DC' },
        { t: '反电动势 e = K·ω 归零，线圈靠惯性转一点就停', col: '#7DD3FC' },
        { t: '电动机必须通电才能持续转动', col: '#FFD54F' },
      ]
    }
    return [
      { t: `I = (E − e)/(R_W + Rr + R_A + r) = ${f2(ui.I)} A`, col: '#A5D6A7', big: true },
      { t: `e = K·ω = ${f2(ui.e)} V（转得越快，反电动势越大）`, col: '#C4B5FD' },
      { t: `稳态：K·I = T0 + B·ω ⇒ n = ${f2(Math.abs(ui.n))} r/s`, col: '#7DD3FC' },
      { t: '转矩 τ = K·I·|cosθ|：过平衡位置时为零 → 靠惯性冲过去', col: '#FFD54F' },
    ]
  }
  if (step === 2) {
    return [
      { t: '无换向器：电流方向不变 ⇒ τ = K·I·cosθ', col: '#CFD8DC', big: true },
      { t: 'θ < 90°：τ > 0（加速）；θ > 90°：τ < 0（减速）', col: '#7DD3FC' },
      { t: '最终停在 θ = 90°：线圈平面 ⊥ 磁感线，转矩为零', col: '#FFD54F' },
      { t: `停住后 e = 0：I = E/(R_W + Rr + R_A + r) = ${f2(E / loopR(ui.Rr))} A`, col: '#C4B5FD' },
    ]
  }
  return [
    { t: `滑片：Rr 10 → 5 → 2 → 0 Ω ⇒ I ${f2(P10.I)} → ${f2(P0.I)} A`, col: '#A5D6A7' },
    { t: `n：${f2(P10.n)} → ${f2(P5.n)} → ${f2(P2.n)} → ${f2(P0.n)} r/s`, col: '#7DD3FC' },
    { t: '只反接电源（或只对调磁极）⇒ 反转；两样同时改 ⇒ 不变', col: '#FFD54F' },
    { t: '电能 → 机械能 + 线圈发热（P = UI 中一部分变成机械能）', col: '#C4B5FD' },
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

/** 记录表（④）：4 个滑变工作点，逐行揭示 */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 118
  darkPanel(ctx, x, y, w, h)
  const rows = PTS.map((p, i) => ({ nm: String(i + 1), p, tag: ['保护位', '', '', '最小'][i] }))
  let shown = 0
  if (t >= TL3.R1) shown = 1
  if (t >= TL3.R2) shown = 2
  if (t >= TL3.R3) shown = 3
  if (t >= TL3.R4) shown = 4
  const title = '记录表：只改滑片（Rr），读出 I 与 n'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })

  const cN = x + 30, cR = x + 104, cI = x + 180, cN2 = x + 256
  txt(ctx, '次', cN, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'Rr / Ω', cR, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'I / A', cI, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  txt(ctx, 'n / r·s⁻¹', cN2, y + 34, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  const live = ui.manual && ui.on && ui.comm
  rows.forEach((row, i) => {
    const yy = y + 53 + i * 14.5
    const on = i < shown || (live && i === 0)
    const use = live && i === 0
    if (on) {
      rr(ctx, x + 11, yy - 8.6, w - 22, 12.0, 4)
      ctx.fillStyle = use ? 'rgba(129,199,132,0.14)' : 'rgba(255,213,79,0.07)'
      ctx.fill()
    }
    const Rr = use ? ui.Rr : row.p.Rr
    const I = use ? ui.I : row.p.I
    const n = use ? Math.abs(ui.n) : row.p.n
    txt(ctx, use ? '手' : row.nm, cN, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center' })
    txt(ctx, on ? f1(Rr) : '—', cR, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.6, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(I) : '—', cI, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.6, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(n) : '—', cN2, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.6, weight: 900, align: 'center', font: MONO })
  })
  const foot = shown >= 4
    ? `I ×${f2(P0.I / P10.I)} 而 n ×${f1(P0.n / P10.n)} ⇒ 电流↑ 转速↑（不是正比）`
    : '滑片左移：接入电阻变小 → 电流变大 → 转速变快'
  txt(ctx, foot, x + w / 2, y + 104, { color: shown >= 4 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 8.0, w - 22), weight: 900, align: 'center' })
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
  if (step === 3) y = tableCard(ctx, G, step, t, ui, y)
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['电动机 = 磁极 + 线圈 + 换向器 + 电刷（通电才转）', '#66BB6A', true] : ['观察：5 件器材怎么串？线圈靠什么持续转？', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['断开：I = 0，线圈停转（电动机必须通电）', '#90A4AE', true]
    else if (t >= TL1.SPIN) rt = [`通电：换向器每半圈换向一次 ⇒ 连续转动（n = ${f2(Math.abs(ui.n))} r/s）`, '#66BB6A', true]
    else rt = ['观察：合闸后线圈往哪边转？转到竖直时发生了什么？', '#FFD54F', false]
  } else if (step === 2) {
    if (ui.manual) rt = [`手动：θ = ${f0(Math.abs(ui.th) * DEG)}° · I = ${f2(ui.I)} A ⇒ ${ui.swingDone && ui.on ? '停在平衡位置' : '摆动中'}`, '#66BB6A', true]
    else if (t >= TL2.CLOSE[1] + 0.3 && ui.swingDone) rt = ['拆掉换向器：线圈停在平衡位置 θ = 90°（转不过去）', '#66BB6A', true]
    else rt = ['观察：没有换向器，线圈能转满一圈吗？', '#FFD54F', false]
  } else {
    rt = t >= TL3.CONC ? ['电流↑ 转速↑｜只改电流方向或磁场方向之一 ⇒ 反转', '#66BB6A', true]
      : ui.rev && ui.swapMag ? ['电源反接 + 磁极对调 ⇒ 转向恢复原方向']
        : ui.rev ? ['电源两极对调 ⇒ 转向反转（转速大小不变）', '#FFD54F', false]
          : ['观察：滑片左移时电流表读数与转速怎么变？', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 5 ? '电动机 = 磁极 + 线圈 + 换向器 + 电刷' : '按顺序认识 5 件器材与结构', '#90A4AE'],
    ]
  }
  if (step === 1) {
    const out = [[ui.on ? '● 通路' : '○ 断路', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`Rr = ${f1(ui.Rr)} Ω`, '#FFD54F'])
    if (ui.on) {
      out.push([`I = ${f2(ui.I)} A`, '#7DD3FC'])
      out.push([`n = ${f2(Math.abs(ui.n))} r/s`, '#A5D6A7'])
      out.push([`e = ${f2(ui.e)} V`, '#C4B5FD'])
    } else out.push(['线圈不转', '#90A4AE'])
    return out
  }
  if (step === 2) {
    return [
      ['换向器：已拆', '#FFB74D'],
      [`θ = ${f0(Math.abs(ui.th) * DEG)}°`, '#C4B5FD'],
      [ui.on ? `I = ${f2(ui.I)} A` : '开关断开', ui.on ? '#7DD3FC' : '#90A4AE'],
      ['- - - 竖直虚线：平衡位置', '#90A4AE'],
    ]
  }
  const out = [
    [`Rr = ${f1(ui.Rr)} Ω`, '#FFD54F'],
    [`I = ${f2(ui.I)} A`, '#7DD3FC'],
    [`n = ${f2(Math.abs(ui.n))} r/s`, '#A5D6A7'],
  ]
  if (ui.rev) out.push(['电源：已反接', '#FFB74D'])
  if (ui.swapMag) out.push(['磁极：S 左 N 右', '#FF8A65'])
  return out
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow, flash) {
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
  drawLoopStage(ctx, G, LG, step, t, ui, clock, flow, hlIdx, flash)
  const legY = Math.min(LG.yB + 44 * LG.s, G.stageBot - 2)
  drawLegend(ctx, G, legY, ui.on)
  if (step === 3 && t >= TL3.CONC) drawBanner(ctx, G, '电流 ↑ 转速 ↑ ｜ 只改电流方向或磁场方向之一 ⇒ 反转（两者同改 ⇒ 不变）', '#66BB6A')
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
export default function ElectricMotorScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0,
    sw: null, r: null, comm: null, rev: null, swapMag: null,
    th: 0, om: 0, oscT: 0, prevC: 1, flipT: -10,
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
      const st0 = stateOf(s.step, s.t, s)
      /* 转子转角：有换向器 → 角速度一阶跟随积分；无换向器 → 解析阻尼摆动 θ(t) */
      if (st0.comm) {
        const wT = st0.on ? st0.dir * steady(st0.Rr).w : 0
        s.om += (wT - s.om) * Math.min(1, dt / 0.22)
        s.th += s.om * dt
        const c = Math.cos(s.th)
        if (s.prevC * c < 0) {
          s.flipT = s.clock
          if (st0.on) ding('ok')
        }
        s.prevC = c
        if (s.th > Math.PI * 2) s.th -= Math.PI * 2
      } else if (st0.on) {
        s.oscT += dt
        const o = swingAt(s.oscT)
        s.om = o.om
        s.th = st0.dir * o.th
      } else {
        s.om = 0
      }
      const ui = stateOf(s.step, s.t, s)
      if (ui.on) s.flow = (s.flow + dt * (18 + 26 * (ui.I / P0.I))) % 23
      const flash = s.clock - s.flipT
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
          drawScene(ctx, L, s.step, s.t, ui, s.clock, s.flow, flash)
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${s.comm === null ? 'a' : s.comm ? 1 : 0}|${s.rev === null ? 'a' : s.rev ? 1 : 0}|${s.swapMag === null ? 'a' : s.swapMag ? 1 : 0}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}|${Math.round(Math.abs(ui.th) * DEG)}|${Math.round(Math.abs(ui.n) * 100)}`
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
    s.comm = null
    s.rev = null
    s.swapMag = null
    s.th = 0
    s.om = 0
    s.oscT = 0
    s.prevC = 1
    s.flipT = -10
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

  /** 手动控制：拆 / 装换向器、对调电源两极、对调磁极（等价于实物操作） */
  function toggleComm() {
    const cur = S.current
    const st = stateOf(cur.step, cur.t, cur)
    cur.comm = !st.comm
    cur.oscT = 0
    cur.th = 0
    cur.om = 0
    cur.prevC = 1
    cur.run = false
    cur.sw = cur.sw === null ? true : cur.sw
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
  function toggleMag() {
    const cur = S.current
    const st = stateOf(cur.step, cur.t, cur)
    cur.swapMag = !st.swapMag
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
    if (Math.abs(dx - LG.swX) <= LG.hSw + 14 * sc && Math.abs(dy - LG.yB) <= 28 * sc) {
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
    if (cur.step < 1) return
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
      ['电源', `${f2(E)} V`, GOLD_D, '电源'],
      ['电流表', `${AMM_FS} A 档`, '#1565C0', '电表'],
      ['线圈电阻', `${f2(R_W)} Ω`, '#6A1B9A', '线圈'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['转速 n', `${f2(Math.abs(ui.n))} r/s`, ui.on ? '#2E7D32' : '#78909C', 'n'],
      ['反电动势 e', `${f2(ui.e)} V`, ui.on ? '#6A1B9A' : '#78909C', 'e'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['转角 θ', `${f0(Math.abs(ui.th) * DEG)}°`, ui.on ? '#6A1B9A' : '#78909C', 'θ'],
      ['转速 n', `${f2(ui.n)} r/s`, ui.on ? '#2E7D32' : '#78909C', 'n'],
    ]
  } else {
    liveItems = [
      ['电流 I', `${f2(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['转速 n', `${f2(Math.abs(ui.n))} r/s`, ui.on ? '#2E7D32' : '#78909C', 'n'],
      ['转向', ui.on ? (ui.dir > 0 ? '↺ 逆时针' : '↻ 顺时针') : '—', GOLD_D, '转向'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电动机原理'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物）。按「Tab2 开工体检」6 条：
       器材栏「闸刀开关」正名为「开关」（↔ TYPES.switch.label），hint 落到本课操作 */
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
          <BuilderSVG
            ref={builderRef}
            wireColor={s.wireColor}
            emptyHint="从右侧器材栏拖入「电动机」「电池组」「开关」「电流表」「滑动变阻器」，再点接线柱连线"
          />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            purpose="自己动手搭一台电动机的电路：接对了转、接反了反转，电流越大转得越快。"
            steps={[
              '① 从右侧器材栏拖「电动机」「电池组」「开关」「电流表」「滑动变阻器」到桌面（点一下也能加进来）',
              '② 连线：电池正极 → 开关 → 电流表「0.6A」柱（「−」柱出）→ 滑动变阻器「一上一下」（上、下各接一柱）→ 电动机红柱；电动机黑柱 → 电池负极',
              '③ 闭合开关前，把滑动变阻器滑片移到阻值最大处（保护电路）',
              '④ 轻点开关的闸刀合闸：电流表有读数、电动机转子转起来；把滑片往接入电阻小的方向移，电流变大、转速变快',
              '⑤ 断开后把电动机红、黑两柱的接线对调再接：转子反转；双击电表可显示读数；「重置」清空桌面',
            ]}
            hint={`电动机接线柱有极性：红柱接电池正极、黑柱接负极时按一个方向转，两柱对调就反转。本课回路：电池组（${f2(E)} V）→ 开关 → 电流表（接 0.6 A 柱，串联）→ 滑动变阻器（「一上一下」接入）→ 电动机，全部串联；闭合开关前滑片置阻值最大处（保护电路）。引擎把电动机按 ${f1(R_W)} Ω 线圈电阻算电流：滑变 10 Ω 时 I ≈ ${f2(E / loopR(10))} A，滑片往 0 Ω 移电流变大、转子转得更快（Tab2 按纯电阻估算，未计转动后的反电动势，所以读数比 Tab1 稳态电流略大，属正常口径差）。通电时间要短，线圈会发热。`}
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'motorNB', name: '电动机', icon: thumb('motorNB') },
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
              { type: 'rheostat', name: '滑动变阻器', icon: thumb('rheostat') },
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
              data-i={f2(ui.I)}
              data-n={f2(ui.n)}
              data-rr={f1(ui.Rr)}
              data-dir={ui.dir}
              data-status={readoutData(step, t, ui).status}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '电动机原理' : '⚡ 电动机原理'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '换向器 · 转向 · 转速' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 原理课</span>}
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
              <div style={styles.manualHint}>手动模式：已改开关 / 滑片 / 换向器 / 电源 / 磁极（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
                <button
                  type="button"
                  data-ctrl="comm"
                  style={{ ...styles.ctrlBtn, ...(!ui.comm ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleComm}
                >
                  {ui.comm ? '拆掉换向器' : '装回换向器'}
                </button>
                <button
                  type="button"
                  data-ctrl="rev"
                  style={{ ...styles.ctrlBtn, ...(ui.rev ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleRev}
                >
                  {ui.rev ? '恢复电源' : '对调电源'}
                </button>
                <button
                  type="button"
                  data-ctrl="mag"
                  style={{ ...styles.ctrlBtn, ...(ui.swapMag ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleMag}
                >
                  {ui.swapMag ? '恢复磁极' : '对调磁极'}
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
/* 样式（全幅场景画布 + 加宽侧栏，与 ElectromagnetScene / OstersExperimentScene 同一套） */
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
  ctrlBtn: { border: '1px solid #CFD8DC', background: '#F8FAFC', color: '#455A64', borderRadius: 8, padding: '4px 9px', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap', lineHeight: 1.3 },
  ctrlBtnCompact: { padding: '3px 6px', fontSize: 10.2 },
  ctrlOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100' },
}