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
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA, fitFs } from './shmRig.js'
import {
  EI, loopR, pointAt, POINTS, vFromDrag, dirCase,
} from './electromagneticInductionModel.js'

/**
 * ElectromagneticInductionScene — 电磁感应（法拉第实验）· 电学第 13 项
 *
 *   Tab1 📊 实验演示（暗场四步）：
 *     ① 认器材与接法：蹄形磁铁 N 上 S 下（磁感线向下）→ 导体棒 AB 横穿两极缝 → 灵敏电流计 → 开关 → 导线
 *     ② 不切割就没有电流：棒静止、以及沿磁感线方向上下移动 —— 指针都不动（ε = 0）
 *     ③ 水平切割：0.25 / 0.5 / 1.0 m/s → ε 10 / 20 / 40 mV → 0.20 / 0.40 / 0.80 mA（19.9% / 39.8% / 79.7% 满偏）
 *     ④ 改方向：只改运动方向 → 反向；只对调磁极 → 反向；两者同时改 → 方向不变（ε = BLv，方向由右手定则定）
 *
 *   物理口径全部来自 electromagneticInductionModel.js（ε = B·L·v 走 physics/faraday.js 的 emfFromRod）：
 *     B = 0.4 T、L = 0.10 m、R总 = 50 Ω（电流计）+ 0.2 Ω（棒）、电流计满偏 1.0 mA、中央零点；
 *     画面统一 1:50 慢放（真实 1 m/s ↔ 画面 28 单位/秒），读数一律按真实值。
 *
 *   Tab2 🔧 自己动手：共享 BuilderSVG 自由搭建台（1:1 实物），按「Tab2 开工体检」只做改名 + hint 订正。
 */

/* ==================== 口径 ==================== */
const B0 = EI.B                  // 0.4 T
const L0 = EI.L                  // 0.10 m
const R_TOT = loopR()            // 50.2 Ω
const FS = EI.FS                 // 1.0 mA
const R_GALV = EI.R_GALV
const AMP = 14                   // 棒左右可移动幅度（设计单位）
const P1 = POINTS[0]             // 0.25 m/s
const P2 = POINTS[1]             // 0.5 m/s
const P3 = POINTS[2]             // 1.0 m/s
const DEAD = 0.02                // 速度死区：小于 2 cm/s 视为“停住”（读数是 0.00）

const f0 = (v) => v.toFixed(0)
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const mV = (e) => (Math.abs(e) * 1000).toFixed(1)
const mA = (i) => (Math.abs(i) * 1000).toFixed(2)
const pct = (v) => `${(Math.abs(v) * 100).toFixed(0)}%`
/** 方向文字（带死区，避免 −0.0004 显示成“向左”） */
const dirTxt = (v) => (v > DEAD ? '向右' : v < -DEAD ? '向左' : '停住')
const poleTxt = (p) => (p > 0 ? 'N 上 S 下' : 'N 下 S 上')
const PI = Math.PI

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.6, 10.4, 9.0]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5, 5.8], SW: 6.6, SUM: 7.4 }
const TL1 = { STILL: [0.0, 1.0], VERT: [1.0, 5.2], BACK: 5.2, SUM: 8.2 }
const TL2 = { ROWS: [1.2, 5.8, 8.4] }
const TL3 = { SWEEPS: [0.6, 2.2, 4.0, 6.0], CONC: 7.4 }

const TOP_TITLE = [
  '① 认器材与接法：蹄形磁铁（N 上 S 下）→ 导体棒 AB → 灵敏电流计 → 开关 → 导线',
  '② 不切割就没有电流：棒静止、沿磁感线上下移动 —— 指针都不动',
  '③ 水平切割磁感线：拖得越快，电动势越大，指针偏得越多',
  '④ 改方向：只改运动方向或只换磁极，电流都反向；两者同时改，方向不变',
]
const STEPS = [{ short: '① 认器材' }, { short: '② 不切割' }, { short: '③ 切割·大小' }, { short: '④ 方向' }]
const EL_NAMES = ['蹄形磁铁 N/S', '导体棒 AB', '灵敏电流计', '开关', '导线回路']

const STEP_CANVAS = [
  [
    '蹄形磁铁：N 极在上（红）、S 极在下（蓝），两极之间是匀强磁场，磁感线由 N 指向 S（向下）',
    '导体棒 AB 横穿在两极的缝隙里：两端 A、B 用导线接到灵敏电流计的两个接线柱上',
    '灵敏电流计是指针居中（0）的表：电流从 + 柱流入 → 指针偏向一侧；电流反向 → 指针偏向另一侧',
    '开关闭合，回路接通 —— 但现在还没有电流：因为导体棒没有动',
  ],
  [
    '棒静止不动：导体没有切割磁感线 ⇒ 感应电动势 ε = 0，指针停在 0',
    '把棒沿磁感线方向上下移动：运动方向与磁感线平行，也没有切割 ⇒ 仍然 ε = 0',
    '有磁场、有闭合回路，还不够：必须是「闭合电路的一部分导体做切割磁感线运动」',
    '若把开关断开：即使切割，回路不闭合，也没有感应电流（但棒两端仍有电动势）',
  ],
  [
    `棒水平左右移动 = 切割磁感线 ⇒ 产生感应电流，指针偏转`,
    `0.25 m/s：ε = BLv = ${mV(P1.emf)} mV，i = ${mA(P1.i)} mA（${pct(P1.frac)} 满偏）`,
    `0.5 m/s：ε = ${mV(P2.emf)} mV、i = ${mA(P2.i)} mA（${pct(P2.frac)}）；1.0 m/s：ε = ${mV(P3.emf)} mV、i = ${mA(P3.i)} mA（${pct(P3.frac)}）`,
    '速度加倍 → 电动势加倍 → 电流加倍 → 指针偏转角加倍（ε = BLv）',
  ],
  [
    '向右切割（N 上 S 下）：指针偏向一侧，记作“正”',
    '只把棒往回拖（运动方向反了）：指针偏向另一侧 —— 电流反了',
    '只把磁极对调（N 下 S 上）：指针同样偏向另一侧 —— 磁场方向反了，电流也反',
    '运动方向和磁场方向同时反过来：指针又回到原来的那一侧 —— 两个“反”抵消',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '重现**法拉第实验**：**闭合电路的一部分导体**在磁场中做**切割磁感线**运动，导体中就产生**感应电流**（**磁生电**）；弄清感应电流的**方向**由运动方向与磁场方向共同决定。',
  principle: [
    '**① 产生条件**：电路**闭合** + 只有**一部分**导体在磁场中 + 做**切割磁感线**运动。三条缺一不可。',
    '**② 电动势**：ε = B·L·v —— 磁场越强、导体在磁场中的有效长度越长、运动越快，电动势越大。',
    '**③ 电流**：i = ε / R总，R总 = 电流计内阻 + 导体棒与导线电阻 ≈ ' + f1(R_TOT) + ' Ω。',
    '**④ 方向**：由**导体运动方向**和**磁场方向**共同决定 —— 只改一个，电流反向；两个同时改，电流方向不变。',
  ].join('\n'),
  apparatus: [
    `**① Tab1**：蹄形磁铁（N 上 S 下，缝间 B ≈ ${f1(B0)} T）、导体棒 AB（有效长度 L = ${f0(L0 * 100)} cm，电阻 0.2 Ω）、灵敏电流计（中央零点、满偏 ${f0(FS * 1000)} mA、内阻 ${f0(R_GALV)} Ω）、开关、导线。`,
    '**② Tab2**：同样这几件都在器材栏里（蹄形磁铁、导体棒、灵敏电流计、开关、导线，另有灯泡 / 电流表 / 电压表 / 滑变可自由加）。',
    '**③ 电流计为什么用“中央零点”表**：感应电流方向会变，指针必须能向左右两边偏；普通电流表反接会反偏打表。',
    '**④ 量级**：ε 只有几十毫伏、i 不到 1 mA —— 所以必须用灵敏电流计，普通电流表（0.6 A 档）根本看不出偏转。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 **蹄形磁铁 → 导体棒 AB → 灵敏电流计 → 开关 → 导线回路**。',
      '看清磁感线方向：**N 在上、S 在下**，5 条虚线箭头**向下**（磁体外部 N → S）。',
      '导体棒 AB 横穿两极缝隙，两端 A、B 用导线接到电流计的 **−、+** 两个接线柱。',
      '开关闭合、回路接通，此时指针 **停在 0** —— 因为棒还没动。',
    ],
    [
      '先让棒**静止不动**：指针停在 0，ε = 0（有磁场也没用）。',
      '再把棒**沿磁感线方向上下移动**：运动方向与磁感线平行，仍然**没有切割**，指针依然不动。',
      '对照：磁场、闭合回路都具备，唯独缺了「切割磁感线」这一个条件。',
      '顺手试一下把开关断开：切割时也没电流 —— **回路必须闭合**。',
    ],
    [
      '让棒**水平左右移动**（横着切过竖直的磁感线）：指针立刻偏转，说明产生了感应电流。',
      `慢拖 0.25 m/s：ε ≈ **${mV(P1.emf)} mV**、i ≈ **${mA(P1.i)} mA**；中等 0.5 m/s：ε ≈ ${mV(P2.emf)} mV、i ≈ ${mA(P2.i)} mA。`,
      `快拖 1.0 m/s：ε ≈ **${mV(P3.emf)} mV**、i ≈ **${mA(P3.i)} mA**（${pct(P3.frac)} 满偏）。`,
      '结论：**拖得越快，电动势越大，指针偏得越多**（ε = BLv，v 加倍 ε 也加倍）。',
    ],
    [
      '记下第一组：**向右**切割、N 上 S 下 → 指针偏右（记作“正”）。',
      '只把棒**往回拖**：指针偏左 —— **只改运动方向，电流反向**。',
      '只把**磁极对调**（N 下 S 上）再向右拖：指针也偏左 —— **只改磁场方向，电流同样反向**。',
      '**运动方向和磁场方向同时反过来**：指针又回到右边 —— 两个“反”抵消，方向不变。',
    ],
  ],
  notes: [
    [
      '导体棒要**横穿**两极缝隙（不能贴在极面上），否则有效长度变小、电流更弱。',
      '磁感线方向记牢：磁体**外部由 N 极指向 S 极**；本页是 N 上 S 下，所以磁感线向下。',
      '⚠ 电流计是**中央零点**表：读数可以向左也可以向右，别当成“打表坏了”。',
    ],
    [
      '**静止**与**沿磁感线方向运动**都不产生电流 —— 这两种“不动”常被学生混淆。',
      '⚠ 开关必须**闭合**：断开时 ε 仍在（棒两端有电动势），但 i = 0，指针不动。',
      '判断依据只看**有没有切割磁感线**，不看磁场强弱、也不看导体是否在磁场里。',
    ],
    [
      `本页电流计满偏只有 **${f0(FS * 1000)} mA**，读数在 0.2~0.8 mA 之间；换成 0.6 A 档的电流表几乎看不出偏转。`,
      '画面为看清运动已**慢放 50 倍**；v、ε、i 的读数都是**真实值**，不受慢放影响。',
      '拖得越快读数越大，但**不要猛甩**：真实实验里过快会看不清指针、导线也容易扯断。',
    ],
    [
      '判断方向时**一次只改一个条件**（控制变量），否则说不清是哪个“反”起了作用。',
      '“对调磁极”是**把磁铁上下翻过来**（N 下 S 上），不是把导体棒翻面。',
      '⚠ 结论里不要说“磁场越强电流越大就一定越快”：方向与大小是两件事，大小看 ε = BLv，方向看运动与磁场。',
    ],
  ],
  conclusion: [
    [
      '电磁感应：**闭合电路的一部分导体切割磁感线 → 产生感应电流**（磁生电）。',
      '装置 = 蹄形磁铁 + 导体棒 + 灵敏电流计 + 开关 + 导线。',
    ],
    [
      '静止、沿磁感线方向运动 → **ε = 0**；开关断开 → 有 ε 但 **i = 0**。',
      '产生感应电流的条件：**闭合回路 + 部分导体 + 切割磁感线**。',
    ],
    [
      `ε = BLv：0.25 / 0.5 / 1.0 m/s → ${mV(P1.emf)} / ${mV(P2.emf)} / ${mV(P3.emf)} mV，i = ${mA(P1.i)} / ${mA(P2.i)} / ${mA(P3.i)} mA。`,
      '速度加倍，电动势与电流都加倍；指针偏转角也随之翻倍。',
    ],
    [
      '只改运动方向 **或** 只改磁场方向 → 电流**反向**；两者同时改 → 电流方向**不变**。',
      '这就是发电机“线圈转一圈、电流反向两次”的根源（下一项手摇发电机）。',
    ],
  ],
  primaryIdle: ['▶ 演示：认识器材与接法', '▶ 演示：不切割就没有电流', '▶ 演示：切割·越快越大', '▶ 演示：改方向'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：B = ${f1(B0)} T、L = ${f0(L0 * 100)} cm、R总 = ${f0(R_GALV)} Ω（电流计）+ 0.2 Ω（棒）≈ ${f1(R_TOT)} Ω、电流计满偏 ${f0(FS * 1000)} mA（中央零点）。ε = BLv ⇒ 0.25/0.5/1.0 m/s → ${mV(P1.emf)}/${mV(P2.emf)}/${mV(P3.emf)} mV、${mA(P1.i)}/${mA(P2.i)}/${mA(P3.i)} mA（${pct(P1.frac)}/${pct(P2.frac)}/${pct(P3.frac)} 满偏）。画面 1:50 慢放（真实 1 m/s ↔ 画面 28 单位/秒），v、ε、i 一律真实值。Tab2 的共享电流计表盘印 ±150 mA、导体棒按教学标定放大速度，是“为了看清指针”，与 Tab1 的真实量级不同（见 tab2.md），共享件与 CFG 未改。`
const FOOT_COMPACT = `口径：B = ${f1(B0)} T、L = ${f0(L0 * 100)} cm、R总 ≈ ${f1(R_TOT)} Ω、电流计 ${f0(FS * 1000)} mA。ε = BLv ⇒ ${mV(P1.emf)}/${mV(P2.emf)}/${mV(P3.emf)} mV、${mA(P1.i)}/${mA(P2.i)}/${mA(P3.i)} mA。只改运动方向或磁极 → 反向；同时改 → 不变。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版九年级全一册 · 第二十章 电与磁 · 第 5 节 磁生电'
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
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = 'sine'
    o.frequency.setValueAtTime(kind === 'warn' ? 300 : 660, t0)
    o.frequency.exponentialRampToValueAtTime(kind === 'warn' ? 200 : 990, t0 + 0.08)
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.exponentialRampToValueAtTime(0.06, t0 + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16)
    o.connect(g); g.connect(ac.destination)
    o.start(t0); o.stop(t0 + 0.18)
  } catch (e) { /* 静音环境忽略 */ }
}

/* ==================== 布局几何 ==================== */
const PW = 252
function ecLayout(w, h) {
  const k = Math.min(h / 500, w / 700) || 1
  const W = w / k, H = h / k
  return { k, W, H, left: -W / 2, right: W / 2, top: -H / 2, bottom: H / 2 }
}
function ecGeom(L, panelOn = true) {
  const panelX = panelOn ? L.right - 16 - PW : L.right - 16
  const x0 = L.left + 14
  const stageRight = panelX - (panelOn ? 14 : 0)
  const stageTop = L.top + 84
  const stageBot = L.bottom - 50
  const stageW = stageRight - x0
  const cx = (x0 + stageRight) / 2
  return { PW, k: L.k, W: L.W, H: L.H, left: L.left, right: L.right, top: L.top, bottom: L.bottom, panelX, x0, stageRight, stageTop, stageBot, stageW, cx }
}

/**
 * 舞台几何（设计框 350 × 240，全部单位都乘 s）：
 *   · 蹄形磁铁在左（正视：红 N 臂在上、蓝 S 臂在下，5 条竖直向下的磁感线）
 *   · 导体棒 AB 横穿两极缝，左右可移动 ±AMP
 *   · 灵敏电流计（圆表盘、中央零点）在右，回路沿「A → 下 → 底 → 表 → 上 → B」一圈
 */
function eiGeom(G) {
  const availTop = G.stageTop + 2
  const availH = G.stageBot - availTop
  const wantW = 350, wantH = 240
  let s = Math.min((G.stageW - 14) / wantW, (availH - 54) / wantH)
  s = Math.max(0.52, Math.min(1.55, s))
  const bw = wantW * s, bh = wantH * s
  const ox = G.cx - bw / 2
  const oy = availTop + Math.max(0, (availH - (bh + 34 * s)) / 2)
  const X = (u) => ox + u * s
  const Y = (v) => oy + v * s

  const mag = { x1: X(28), x2: X(168), yN: Y(40), yN2: Y(70), yS: Y(132), yS2: Y(162) }
  const rodY = Y(106)                   // A 端（左、低）在缝的下半，B 端抬高 16 → 斜穿（一点透视提示）
  const rodSlope = 16 * s
  const rodLen = 186 * s
  const rodA = { x: X(12), y: rodY }
  const galv = { cx: X(302), cy: Y(132), r: 42 * s }
  const railTop = Y(30)
  const railBot = Y(214)
  const swA = X(140), swB = X(168), swY = railBot
  return {
    s, ox, oy, bw, bh, mag, rodY, rodSlope, rodLen, rodA, galv, railTop, railBot,
    swA, swB, swY, X, Y,
    panelX: G.panelX, stageW: G.stageW, stageBot: G.stageBot,
    // 回路四个折点（A 端与 B 端随棒位置在 drawStage 里算）
    railX: galv.cx,
  }
}

/* ==================== 状态机 ==================== */
/** ③ 切割：三段扫掠（左右交替，中间停顿 v = 0） */
const SEG2 = [
  { a: 0, b: 0.8, x0: -AMP, x1: -AMP, v: 0 },
  { a: 0.8, b: 4.8, x0: -AMP, x1: AMP, v: 0.25 },
  { a: 4.8, b: 5.4, x0: AMP, x1: AMP, v: 0 },
  { a: 5.4, b: 7.4, x0: AMP, x1: -AMP, v: -0.5 },
  { a: 7.4, b: 8.0, x0: -AMP, x1: -AMP, v: 0 },
  { a: 8.0, b: 9.0, x0: -AMP, x1: AMP, v: 1.0 },
  { a: 9.0, b: 10.0, x0: AMP, x1: -AMP, v: -1.0 },
  /* 末段跨过 DUR（10.4），让“定格”那一帧仍以 1.0 m/s 在切（读数 40 mV / 0.80 mA，不留 0 的假象） */
  { a: 10.0, b: 11.0, x0: -AMP, x1: AMP, v: 1.0 },
]
/** ④ 方向：四次单程扫掠，逐个改条件 */
const SEG3 = [
  { a: 0, b: 0.6, x0: -AMP, x1: -AMP, v: 0, pole: 1 },
  { a: 0.6, b: 1.6, x0: -AMP, x1: AMP, v: 1.0, pole: 1, tag: '向右 · N 上 S 下' },
  { a: 1.6, b: 2.2, x0: AMP, x1: AMP, v: 0, pole: 1 },
  { a: 2.2, b: 3.2, x0: AMP, x1: -AMP, v: -1.0, pole: 1, tag: '向左（只改运动方向）' },
  { a: 3.2, b: 4.0, x0: -AMP, x1: -AMP, v: 0, pole: 1 },
  { a: 4.0, b: 5.0, x0: -AMP, x1: AMP, v: 1.0, pole: -1, tag: '向右 · 磁极对调' },
  { a: 5.0, b: 6.0, x0: AMP, x1: AMP, v: 0, pole: -1 },
  { a: 6.0, b: 7.0, x0: AMP, x1: -AMP, v: -1.0, pole: -1, tag: '向左 · 磁极对调（两者同改）' },
  { a: 7.0, b: 9.0, x0: -AMP, x1: -AMP, v: 0, pole: -1 },
]

function planTraj(t, segs) {
  for (const g of segs) {
    if (t < g.b) {
      const k = Math.max(0, Math.min(1, (t - g.a) / Math.max(1e-6, g.b - g.a)))
      return { x: g.x0 + (g.x1 - g.x0) * k, v: g.v, pole: g.pole ?? 1, tag: g.tag || '' }
    }
  }
  const last = segs[segs.length - 1]
  return { x: last.x1, v: 0, pole: last.pole ?? 1, tag: '' }
}

/** 每帧的棒位置 / 速度 / 磁极（自动演示用解析式，可重放、切步不漂） */
function rodTraj(step, t) {
  if (step === 0) return { x: -AMP, v: 0, pole: 1, seg: 'still', dy: 0 }
  if (step === 1) {
    const on = t >= TL1.VERT[0] && t <= TL1.VERT[1]
    const dy = on ? 11 * Math.sin(((t - TL1.VERT[0]) / 1.05) * PI * 2) : 0
    return { x: -AMP, v: 0, pole: 1, seg: on ? 'vertical' : 'still', dy }
  }
  if (step === 2) {
    const p = planTraj(t, SEG2)
    return { ...p, seg: p.v > 0 ? 'right' : p.v < 0 ? 'left' : 'still', dy: 0 }
  }
  const p = planTraj(t, SEG3)
  return { ...p, seg: p.v > 0 ? 'right' : p.v < 0 ? 'left' : 'still', dy: 0 }
}

/** 统一状态：手动优先，其次自动时间轴 */
function stateOf(step, t, s) {
  const auto = rodTraj(step, t)
  const dragging = !!s.drag
  const man = s.man
  let x = auto.x
  let v = auto.v
  let pole = auto.pole
  let seg = auto.seg
  let dy = auto.dy
  let closed = step === 0 ? t >= TL0.SW : true
  if (dragging) {
    x = s.rodX
    v = s.dragV || 0
    seg = v > 0 ? 'right' : v < 0 ? 'left' : 'still'
    dy = 0
  } else if (man && man.on) {
    x = s.rodX
    v = man.dir * man.speed
    seg = v > 0 ? 'right' : v < 0 ? 'left' : 'still'
  } else if (man && man.hold) {
    x = s.rodX
    v = 0
    seg = 'still'
  }
  if (s.poleMan !== null) pole = s.poleMan
  if (s.closedMan !== null) closed = s.closedMan
  const vS = s.vSm || 0
  const pt = pointAt(vS, pole, closed)
  const manual = dragging || (man && (man.on || man.hold)) || s.poleMan !== null || s.closedMan !== null
  return {
    x, v, vS, pole, seg, dy, closed, manual,
    emf: pt.emf, i: pt.i, frac: pt.frac, pct: pt.pct, over: pt.over, dir: pt.dir,
    needle: s.nd || 0,
    moving: Math.abs(vS) > 0.02,
    tag: auto.tag,
  }
}

/* ==================== 基础绘制工具 ==================== */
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

/** 带深色底 + 细边框的小标签（导线会从表盘前后穿过，文字直接压上去会花） */
function pillLabel(ctx, x, y, text, col, fs, mono = false) {
  const ff = mono ? MONO : FONT
  ctx.save()
  ctx.font = `900 ${fs}px ${ff}`
  const tw = ctx.measureText(text).width
  rr(ctx, x - tw / 2 - fs * 0.55, y - fs * 0.8, tw + fs * 1.1, fs * 1.6, fs * 0.8)
  ctx.fillStyle = 'rgba(6,14,26,0.93)'
  ctx.fill()
  ctx.strokeStyle = hexA(col, 0.5)
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, text, x, y, { color: col, fs, weight: 900, align: 'center', font: ff })
}

function pathLen(pts) {
  let tot = 0
  for (let i = 1; i < pts.length; i++) tot += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  return tot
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
  const tot = pathLen(pts)
  if (tot < 4) return
  const off = ((phase % gap) + gap) % gap
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (let d = off; d < tot; d += gap) {
    const p = samplePath(pts, rev ? tot - d : d)
    ctx.beginPath()
    ctx.arc(p.x, p.y, r, 0, PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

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

function drawLegend(ctx, G, y1, on, seg) {
  const lx = G.x0 + Math.max(6, (G.stageW - 268) / 2)
  const s1 = on ? (seg === 'left' ? '红点：感应电流（向左切割）' : '红点：感应电流（向右切割）') : '没有感应电流：ε = 0'
  const s2 = '黄点：自由电子（与电流方向相反）'
  const fs = Math.min(8.4, fitFs(ctx, s2, 8.4, G.stageW - 26))
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1, 2.6, 0, PI * 2); ctx.fill()
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, y1 + 14, 2.3, 0, PI * 2); ctx.fill()
  ctx.restore()
  txt(ctx, s1, lx + 14, y1, { color: on ? '#FF8A80' : '#78909C', fs, weight: 800 })
  txt(ctx, s2, lx + 14, y1 + 14, { color: on ? '#FFE082' : '#78909C', fs, weight: 800 })
}

/* ==================== 器材 ==================== */
const COL_N = '#EF5350'
const COL_S = '#42A5F5'

function hlBox(ctx, x, y, w, h, col) {
  ctx.save()
  rr(ctx, x, y, w, h, 8)
  ctx.strokeStyle = hexA(col, 0.9)
  ctx.lineWidth = 1.6
  ctx.setLineDash([5, 4])
  ctx.stroke()
  ctx.restore()
}

/** 蹄形磁铁（正视）：红 N 臂在上、蓝 S 臂在下，缝里 5 条竖直向下的磁感线 */
function drawMagnet(ctx, LG, ui) {
  const s = LG.s
  const { x1, x2, yN, yN2, yS, yS2 } = LG.mag
  const red = ui.pole < 0 ? COL_S : COL_N
  const blue = ui.pole < 0 ? COL_N : COL_S
  /* 两臂（同色相深浅渐变：对调磁极时红蓝互换也保持一致） */
  const arm = (ya, yb, col) => {
    rr(ctx, x1, ya, x2 - x1, yb - ya, 5 * s)
    const g = ctx.createLinearGradient(0, ya, 0, yb)
    g.addColorStop(0, hexA(col, 0.98))
    g.addColorStop(1, hexA(col, 0.6))
    ctx.fillStyle = g
    ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.save()
    rr(ctx, x1 + 2 * s, ya + 2 * s, x2 - x1 - 4 * s, 3 * s, 2 * s)
    ctx.fillStyle = 'rgba(255,255,255,0.28)'
    ctx.fill()
    ctx.restore()
  }
  arm(yN, yN2, red)
  arm(yS, yS2, blue)
  /* 磁感线（缝里 5 条，向下） */
  const xs = [46, 72, 98, 124, 150]
  for (const u of xs) {
    const x = LG.X(u)
    const yA = yN2 + 2 * s, yB = yS - 2 * s
    ctx.save()
    ctx.strokeStyle = 'rgba(160,196,232,0.55)'
    ctx.lineWidth = 1.1 * s
    ctx.setLineDash([3.4 * s, 3 * s])
    ctx.beginPath(); ctx.moveTo(x, yA); ctx.lineTo(x, yB); ctx.stroke()
    ctx.restore()
    arrowAt(ctx, x, yB - 1 * s, PI / 2, '#9CC0E4', 3.0 * s)
  }
  /* 极名 */
  const nTop = ui.pole > 0
  txt(ctx, nTop ? 'N' : 'S', x2 + 10 * s, (yN + yN2) / 2 + 4 * s, { color: nTop ? '#FF8A80' : '#82B1FF', fs: 13 * s, weight: 900 })
  txt(ctx, nTop ? 'S' : 'N', x2 + 10 * s, (yS + yS2) / 2 + 4 * s, { color: nTop ? '#82B1FF' : '#FF8A80', fs: 13 * s, weight: 900 })
  txt(ctx, '磁感线 B 向下', (x1 + x2) / 2, yS2 + 12 * s, { color: '#78909C', fs: 7.6 * s, weight: 800, align: 'center' })
}

/** 导体棒 AB（略带透视：B 端比 A 端高一点，表示斜穿纸面） */
function drawRod(ctx, LG, ui) {
  const s = LG.s
  const ax = LG.rodA.x + ui.x * s
  const ay = LG.rodA.y + ui.dy * s
  const bx = ax + LG.rodLen
  const by = ay - LG.rodSlope
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'
  ctx.lineWidth = 9 * s
  ctx.beginPath(); ctx.moveTo(ax, ay + 1.4 * s); ctx.lineTo(bx, by + 1.4 * s); ctx.stroke()
  const g = ctx.createLinearGradient(ax, ay, bx, by)
  g.addColorStop(0, '#E8EEF4'); g.addColorStop(0.5, '#B9C6D2'); g.addColorStop(1, '#DDE6EE')
  ctx.strokeStyle = g
  ctx.lineWidth = 7 * s
  ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'
  ctx.lineWidth = 1.6 * s
  ctx.beginPath(); ctx.moveTo(ax + 4 * s, ay - 1.6 * s); ctx.lineTo(bx - 4 * s, by - 1.6 * s); ctx.stroke()
  ctx.restore()
  /* 端点 */
  for (const [px, py, lab] of [[ax, ay, 'A'], [bx, by, 'B']]) {
    ctx.beginPath(); ctx.arc(px, py, 4.2 * s, 0, PI * 2)
    ctx.fillStyle = '#0E1A2E'; ctx.fill()
    ctx.strokeStyle = '#CFD8DC'; ctx.lineWidth = 1.4 * s; ctx.stroke()
    txt(ctx, lab, px, py - 9 * s, { color: '#CFD8DC', fs: 8.4 * s, weight: 900, align: 'center' })
  }
  /* 运动方向箭头（画在棒下方 10 单位处，避开上下两条磁臂） */
  if (ui.moving) {
    const dir = ui.vS > 0 ? 1 : -1
    const cx = (ax + bx) / 2
    const cy = (ay + by) / 2 + 16 * s
    ctx.save()
    ctx.strokeStyle = '#7DD3FC'; ctx.lineWidth = 1.6 * s
    ctx.beginPath(); ctx.moveTo(cx - dir * 26 * s, cy); ctx.lineTo(cx - dir * 6 * s, cy); ctx.stroke()
    ctx.restore()
    arrowAt(ctx, cx - dir * 4 * s, cy, dir > 0 ? 0 : PI, '#7DD3FC', 4.2 * s)
    const vs = `v = ${f2(Math.abs(ui.vS))} m/s`
    pillLabel(ctx, cx + dir * 34 * s, cy, vs, '#7DD3FC', 8.0 * s)
  } else if (ui.seg === 'vertical') {
    const cx = (ax + bx) / 2 + 44 * s
    const cy = (ay + by) / 2
    ctx.save()
    ctx.strokeStyle = '#FFB74D'; ctx.lineWidth = 1.6 * s
    ctx.beginPath(); ctx.moveTo(cx, cy - 13 * s); ctx.lineTo(cx, cy + 13 * s); ctx.stroke()
    ctx.restore()
    arrowAt(ctx, cx, cy - 15 * s, -PI / 2, '#FFB74D', 4.0 * s)
    arrowAt(ctx, cx, cy + 15 * s, PI / 2, '#FFB74D', 4.0 * s)
    pillLabel(ctx, cx, cy - 24 * s, '沿磁感线上下移动', '#FFB74D', 7.6 * s)
  }
}

/** 灵敏电流计（中央零点，±60° 刻度弧） */
function drawGalv(ctx, LG, ui) {
  const s = LG.s
  const { cx, cy, r } = LG.galv
  const frac = Math.max(-1, Math.min(1, ui.needle))
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, PI * 2)
  const g = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.2, cx, cy, r)
  g.addColorStop(0, '#12263F'); g.addColorStop(1, '#08121F')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 2.0 * s; ctx.stroke()
  const a0 = -PI / 2 - 0.62, a1 = -PI / 2 + 0.62
  ctx.strokeStyle = '#8C8471'; ctx.lineWidth = 1.1 * s
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.78, a0, a1); ctx.stroke()
  for (let k = -5; k <= 5; k++) {
    const ang = -PI / 2 + (k / 5) * 0.62
    const r1 = r * (k === 0 ? 0.62 : 0.68), r2 = r * 0.78
    ctx.strokeStyle = k === 0 ? '#ECEFF1' : '#A99C80'
    ctx.lineWidth = k === 0 ? 1.8 * s : 0.9 * s
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
    ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2)
    ctx.stroke()
  }
  txt(ctx, '0', cx, cy - r * 0.9, { color: '#ECEFF1', fs: 8.0 * s, weight: 900, align: 'center' })
  txt(ctx, '−', cx - r * 0.72, cy - r * 0.46, { color: '#90A4AE', fs: 8.0 * s, weight: 900, align: 'center' })
  txt(ctx, '+', cx + r * 0.72, cy - r * 0.46, { color: '#90A4AE', fs: 8.0 * s, weight: 900, align: 'center' })
  const ang = -PI / 2 + frac * 0.62
  ctx.save()
  ctx.strokeStyle = ui.over ? '#FF5252' : '#F4511E'
  ctx.lineWidth = 2.0 * s; ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(244,81,30,0.6)'; ctx.shadowBlur = 4
  ctx.beginPath(); ctx.moveTo(cx, cy)
  ctx.lineTo(cx + Math.cos(ang) * r * 0.82, cy + Math.sin(ang) * r * 0.82)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath(); ctx.arc(cx, cy, 3.0 * s, 0, PI * 2)
  ctx.fillStyle = '#2B2B2B'; ctx.fill()
  /* 表盘丝印（写在盘面下半，指针只扫上半圈） */
  txt(ctx, '灵敏电流计 G', cx, cy + r * 0.4, { color: '#9FB2BE', fs: 7.4 * s, weight: 900, align: 'center' })
  txt(ctx, `${f0(FS * 1000)} mA · 中央零点`, cx, cy + r * 0.68, { color: '#7E93A0', fs: 6.0 * s, weight: 700, align: 'center' })
  const read = Math.abs(ui.vS) < DEAD ? 'i = 0（指针居中）' : `i = ${mA(ui.i)} mA · 偏 ${pct(ui.frac)}`
  /* 读数放在回路底边之下（不与导线重叠） */
  const ry = LG.railBot + 15 * s
  const rfs = Math.min(9.4 * s, fitFs(ctx, read, 9.4 * s, 190 * s))
  ctx.save()
  ctx.font = `900 ${rfs}px ${MONO}`
  const rw = ctx.measureText(read).width
  rr(ctx, cx - rw / 2 - 6 * s, ry - rfs * 0.78, rw + 12 * s, rfs * 1.56, rfs * 0.7)
  ctx.fillStyle = 'rgba(6,14,26,0.94)'
  ctx.fill()
  ctx.strokeStyle = Math.abs(ui.vS) < DEAD ? 'rgba(120,144,156,0.45)' : 'rgba(125,211,252,0.55)'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.restore()
  txt(ctx, read, cx, ry, { color: Math.abs(ui.vS) < DEAD ? '#8FA2B0' : '#7DD3FC', fs: rfs, weight: 900, align: 'center', font: MONO })
}

/** 开关（刀闸符号，画在回路底边） */
function drawSwitch(ctx, LG, closed) {
  const s = LG.s
  const { swA, swB, swY } = LG
  ctx.save()
  ctx.fillStyle = '#90A4AE'
  ctx.beginPath(); ctx.arc(swA, swY, 3.0 * s, 0, PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(swB, swY, 3.0 * s, 0, PI * 2); ctx.fill()
  ctx.strokeStyle = closed ? '#81C784' : '#FFB74D'
  ctx.lineWidth = 2.4 * s
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(swA, swY)
  if (closed) ctx.lineTo(swB, swY)
  else ctx.lineTo(swB - 4 * s, swY - 15 * s)
  ctx.stroke()
  ctx.restore()
  txt(ctx, closed ? '开关闭合' : '开关断开', (swA + swB) / 2, swY + 13 * s, { color: closed ? '#81C784' : '#FFB74D', fs: 7.6 * s, weight: 900, align: 'center' })
}

/* ==================== 舞台 ==================== */
function eiPath(LG, ui) {
  const ax = LG.rodA.x + ui.x * LG.s
  const ay = LG.rodA.y + ui.dy * LG.s
  const bx = ax + LG.rodLen
  const by = ay - LG.rodSlope
  const { cx } = LG.galv
  return {
    ax, ay, bx, by,
    pts: [
      { x: ax, y: ay }, { x: ax, y: LG.railBot }, { x: cx, y: LG.railBot },
      { x: cx, y: LG.railTop }, { x: bx, y: LG.railTop }, { x: bx, y: by },
    ],
  }
}

function drawCircuit(ctx, LG, ui, flow) {
  const s = LG.s
  const P = eiPath(LG, ui)
  const on = ui.closed && Math.abs(ui.vS) > 0.02
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = on ? '#1E88E5' : '#78909C'
  ctx.lineWidth = 2.2 * s
  ctx.beginPath()
  P.pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)))
  ctx.stroke()
  ctx.restore()
  if (on) {
    dotsAlong(ctx, P.pts, { gap: 15 * s, phase: flow, color: 'rgba(255,82,82,0.95)', r: 2.2 * s, rev: ui.dir < 0 })
    dotsAlong(ctx, P.pts, { gap: 15 * s, phase: flow + 7 * s, color: 'rgba(255,213,79,0.85)', r: 1.9 * s, rev: ui.dir > 0 })
    /* 电流方向箭头（顶边与底边各一枚） */
    const dir = ui.dir > 0 ? 1 : -1
    const my = (LG.railTop + LG.railBot) / 2
    arrowAt(ctx, (P.ax + LG.galv.cx) / 2, LG.railBot, dir > 0 ? 0 : PI, '#FF8A80', 4.0 * s)
    arrowAt(ctx, (P.bx + LG.galv.cx) / 2, LG.railTop, dir > 0 ? PI : 0, '#FF8A80', 4.0 * s)
    void my
  }
  drawSwitch(ctx, LG, ui.closed)
}

function drawBanner(ctx, G, text, col) {
  const w = Math.min(G.stageW - 20, 330)
  const y = G.stageBot - 30
  rr(ctx, G.cx - w / 2, y, w, 24, 12)
  ctx.fillStyle = hexA(col, 0.18); ctx.fill()
  ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, G.cx, y + 16, { color: col, fs: fitFs(ctx, text, 9.2, w - 20), weight: 900, align: 'center' })
}

function drawStage(ctx, LG, ui, clock, step, hlIdx) {
  const s = LG.s
  drawMagnet(ctx, LG, ui)
  drawCircuit(ctx, LG, ui, clock * 30)
  drawRod(ctx, LG, ui)
  drawGalv(ctx, LG, ui)
  /* ① 五处器材依次高亮 */
  if (hlIdx >= 0) {
    const { x1, x2, yN, yS2 } = LG.mag
    const boxes = [
      [x1 - 4 * s, yN - 4 * s, x2 - x1 + 8 * s, yS2 - yN + 8 * s, '#FFD54F'],
      [LG.rodA.x + ui.x * s - 6 * s, LG.rodA.y - LG.rodSlope - 14 * s, LG.rodLen + 12 * s, LG.rodSlope + 28 * s, '#7DD3FC'],
      [LG.galv.cx - LG.galv.r - 4 * s, LG.galv.cy - LG.galv.r - 4 * s, LG.galv.r * 2 + 8 * s, LG.galv.r * 2 + 8 * s, '#C4B5FD'],
      [LG.swA - 10 * s, LG.swY - 18 * s, LG.swB - LG.swA + 20 * s, 34 * s, '#A5D6A7'],
      [LG.mag.x1 - 8 * s, LG.railTop - 8 * s, LG.galv.cx + 40 * s - LG.mag.x1, LG.railBot - LG.railTop + 16 * s, '#FFB74D'],
    ]
    const b = boxes[hlIdx]
    if (b) {
      hlBox(ctx, b[0], b[1], b[2], b[3], b[4])
      txt(ctx, EL_NAMES[hlIdx], b[0] + b[2] / 2, b[1] - 5 * s, { color: b[4], fs: 8.0 * s, weight: 900, align: 'center' })
    }
  }
}

/* ==================== 右侧面板 ==================== */
function readoutData(step, t, ui) {
  const blue = '#64B5F6', gold = '#FFD54F', purple = '#C4B5FD', grey = '#78909C', green = '#81C784'
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return {
      tiles: [['磁感应强度', `${f1(B0)} T`, gold], ['有效长度 L', `${f0(L0 * 100)} cm`, blue], ['电流计满偏', `${f0(FS * 1000)} mA`, purple]],
      status: k >= 5 ? '✓ 5 处认全：磁铁 → 导体棒 → 电流计 → 开关 → 导线' : `○ 认识器材与接法（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    return {
      tiles: [
        ['运动情况', ui.seg === 'vertical' ? '沿磁感线移动' : '静止', ui.seg === 'vertical' ? '#FFB74D' : grey],
        ['感应电动势', 'ε = 0', grey],
        ['感应电流', 'i = 0', grey],
      ],
      status: t >= TL1.SUM ? '✗ 不切割磁感线 ⇒ 没有感应电流（条件缺一不可）' : '观察：棒不动 / 上下移动时，指针动了吗？',
      col: t >= TL1.SUM ? '#EF5350' : '#FFD54F',
    }
  }
  if (step === 2) {
    return {
      tiles: [
        ['速度 v', `${f2(Math.abs(ui.vS))} m/s`, ui.moving ? green : grey],
        ['电动势 ε', ui.closed ? `${mV(ui.emf)} mV` : `${mV(ui.emf)} mV`, ui.moving ? gold : grey],
        ['电流 i', ui.closed ? `${mA(ui.i)} mA` : '0（断开）', ui.moving ? blue : grey],
      ],
      status: !ui.closed ? '○ 开关断开：有电动势也没有电流'
        : ui.moving ? `● 切割磁感线：指针偏 ${pct(ui.frac)}，v 越大偏得越多`
          : '○ 棒停住：v = 0 ⇒ ε = 0',
      col: ui.moving ? '#66BB6A' : '#90A4AE',
    }
  }
  const d = dirCase(ui.vS, ui.pole)
  return {
    tiles: [
      ['运动方向', dirTxt(ui.vS), ui.moving ? green : grey],
      ['磁场方向', poleTxt(ui.pole), gold],
      ['电流方向', ui.moving ? (ui.dir > 0 ? '正（偏右）' : '负（偏左）') : '无电流', ui.moving ? blue : grey],
    ],
    status: !ui.moving ? '○ 棒停住：先看这一组的方向，再拖动'
      : d.reversed ? `● ${d.why} ⇒ 电流反向` : `● ${d.why} ⇒ 电流方向不变`,
    col: d.reversed ? '#FFB74D' : '#66BB6A',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  const T = '电磁感应（法拉第实验）'
  txt(ctx, T, x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, T, 11.0, w - 78), weight: 900 })
  const sub = [
    '认器材：磁铁 + 棒 AB + 电流计 + 开关',
    '不切割就没有电流：静止 / 上下移动',
    '切割磁感线：ε = BLv，v 越大越大',
    '方向：改运动或改磁极 → 反向',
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
    txt(ctx, val, bx + bw / 2, y + 46, { color: col, fs: fitFs(ctx, val, 11.6, bw - 10, MONO, 900), weight: 900, align: 'center', font: MONO })
  })
  rr(ctx, x + 11, y + 80, w - 22, 26, 7)
  ctx.fillStyle = hexA(d.col, 0.14); ctx.fill()
  ctx.strokeStyle = hexA(d.col, 0.5); ctx.lineWidth = 1; ctx.stroke()
  txt(ctx, d.status, x + w / 2, y + 93.5, { color: d.col, fs: fitFs(ctx, d.status, 7.4, w - 36), weight: 900, align: 'center' })
  return y + h + 6
}

function formulaLines(step, ui) {
  if (step === 0) {
    return [
      { t: '磁体外部：磁感线由 N 指向 S', col: '#CFD8DC' },
      { t: `本页 B = ${f1(B0)} T，L = ${f0(L0 * 100)} cm`, col: '#FFD54F' },
      { t: `R总 = ${f0(R_GALV)} + 0.2 = ${f1(R_TOT)} Ω`, col: '#7DD3FC' },
      { t: '电流计中央零点：能左能右，才看得出反向', col: '#C4B5FD' },
    ]
  }
  if (step === 1) {
    return [
      { t: '条件是「切割磁感线」：静止 / 平行移动都不算', col: '#CFD8DC', big: true },
      { t: 'ε = BLv，v 与 B 平行 ⇒ v⊥ 分量 = 0 ⇒ ε = 0', col: '#7DD3FC' },
      { t: '开关断开：ε 仍在（棒两端有电动势），i = 0', col: '#FFD54F' },
      { t: '所以三条件：闭合回路 + 部分导体 + 切割', col: '#C4B5FD' },
    ]
  }
  if (step === 2) {
    return [
      { t: `ε = BLv = ${f1(B0)}×${f1(L0)}×v = ${f2(0.4 * 0.1)}×v`, col: '#A5D6A7', big: true },
      { t: `i = ε / ${f1(R_TOT)} Ω ⇒ ${mA(ui.i)} mA`, col: '#7DD3FC' },
      { t: `0.25 / 0.5 / 1.0 m/s → ${mV(P1.emf)} / ${mV(P2.emf)} / ${mV(P3.emf)} mV`, col: '#FFD54F' },
      { t: 'v 加倍 ⇒ ε 加倍 ⇒ 指针偏角加倍（正比）', col: '#C4B5FD' },
    ]
  }
  const d = dirCase(ui.moving ? ui.vS : 1, ui.pole)
  return [
    { t: '方向：右手定则（初中只要求定性判断）', col: '#CFD8DC', big: true },
    { t: `当前：${dirTxt(ui.vS)} · ${poleTxt(ui.pole)}`, col: '#7DD3FC' },
    ui.moving
      ? { t: `判定：${d.why} ⇒ ${d.reversed ? '反向' : '不变'}`, col: '#FFD54F' }
      : { t: '棒停住：i = 0，先拖动再看指针往哪边偏', col: '#90A4AE' },
    { t: '两个“反”同时出现会互相抵消', col: '#C4B5FD' },
  ]
}

function linesCard(ctx, x, y, w, title, lines) {
  const lh = 13.4
  const h = 22 + lines.length * lh + 6
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  lines.forEach((line, i) => {
    const fs = line.big ? 8.6 : line.mono ? 7.4 : 7.6
    txt(ctx, line.t, x + 11, y + 29 + i * lh, { color: line.col, fs: fitFs(ctx, line.t, fs, w - 22), weight: line.big ? 900 : 700 })
  })
  return y + h + 6
}

/** 记录表（③）：0.25 / 0.5 / 1.0 m/s 三行，逐行揭示 */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 108
  darkPanel(ctx, x, y, w, h)
  const title = '记录表：只改速度，读 ε 与 i'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })
  const cw = (w - 22) / 4
  const cV = x + 11 + cw * 0.5, cE = x + 11 + cw * 1.5, cI = x + 11 + cw * 2.5, cP = x + 11 + cw * 3.5
  txt(ctx, 'v / m·s⁻¹', cV, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'ε / mV', cE, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'i / mA', cI, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '偏转', cP, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  let shown = 0
  TL2.ROWS.forEach((tt) => { if (t >= tt) shown += 1 })
  POINTS.forEach((p, i) => {
    const yy = y + 53 + i * 15
    const on = i < shown
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    txt(ctx, on ? f2(p.v) : '—', cV, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center', font: MONO })
    txt(ctx, on ? f0(p.emfMv) : '—', cE, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f2(p.iMa) : '—', cI, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? pct(p.frac) : '—', cP, yy, { color: on ? '#A5D6A7' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
  })
  const foot = shown >= 3 ? 'v 加倍，ε 与 i 都加倍（ε = BLv）' : '拖得越快：电动势越大、指针偏得越多'
  txt(ctx, foot, x + w / 2, y + 96, { color: shown >= 3 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.8, w - 22), weight: 900, align: 'center' })
  return y + h + 6
}

/** ④ 四组对照表：运动方向 × 磁场方向 → 指针方向（逐行揭示） */
const CMP4 = [
  { v: '向右', pole: 'N↑S↓', nd: '+', tag: '起点' },
  { v: '向左', pole: 'N↑S↓', nd: '−', tag: '只改运动' },
  { v: '向右', pole: 'N↓S↑', nd: '−', tag: '只换磁极' },
  { v: '向左', pole: 'N↓S↑', nd: '+', tag: '两者同改' },
]
const CMP_ROWS = [1.6, 3.2, 5.0, 7.0]

function cmpTable(ctx, G, t, y) {
  const x = G.panelX, w = G.PW, h = 112
  darkPanel(ctx, x, y, w, h)
  const title = '对照：运动方向 × 磁场方向 → 指针'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.6, w - 22), weight: 900 })
  const cw = (w - 22) / 4
  const c1 = x + 11 + cw * 0.5, c2 = x + 11 + cw * 1.5, c3 = x + 11 + cw * 2.5, c4 = x + 11 + cw * 3.5
  txt(ctx, '条件', c1, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '运动', c2, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '磁场', c3, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, '指针', c4, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()
  CMP4.forEach((r, i) => {
    const yy = y + 51 + i * 13.4
    const on = t >= CMP_ROWS[i]
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    const c = on ? '#CFD8DC' : '#546E7A'
    txt(ctx, on ? r.tag : '—', c1, yy, { color: on ? '#90A4AE' : '#546E7A', fs: 7.2, weight: 800, align: 'center' })
    txt(ctx, on ? r.v : '—', c2, yy, { color: c, fs: 8.2, weight: 800, align: 'center' })
    txt(ctx, on ? r.pole : '—', c3, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.2, weight: 900, align: 'center' })
    txt(ctx, on ? r.nd : '—', c4, yy, { color: on ? (r.nd === '+' ? '#7DD3FC' : '#FF8A80') : '#546E7A', fs: 10.4, weight: 900, align: 'center', font: MONO })
  })
  const n = CMP_ROWS.filter((tt) => t >= tt).length
  const foot = n >= 4 ? '同向 + ｜ 只改一个 → 反号 ｜ 两个都改 → 回到 +' : '逐组记录：先看运动方向，再看磁场方向'
  txt(ctx, foot, x + w / 2, y + 101, { color: n >= 4 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.4, w - 22), weight: 900, align: 'center' })
  return y + h + 6
}

function resultBox(ctx, G, y, text, col, on) {
  const x = G.panelX, w = G.PW, h = 30
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = hexA(col, on ? 0.2 : 0.08); ctx.fill()
  ctx.strokeStyle = hexA(col, on ? 0.85 : 0.35); ctx.lineWidth = 1.2; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: on ? col : hexA(col, 0.85), fs: fitFs(ctx, text, 8.4, w - 16), weight: 900, align: 'center' })
}

function drawPanel(ctx, G, step, t, ui) {
  let y = headCard(ctx, G, step)
  y = drawReadout(ctx, G, step, t, ui, y)
  y = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', formulaLines(step, ui))
  if (step === 2) y = tableCard(ctx, G, step, t, ui, y)
  if (step === 3) y = cmpTable(ctx, G, t, y)
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['完整回路：磁铁 + 棒 AB + 电流计 + 开关（已闭合）', '#66BB6A', true]
      : ['观察：磁感线朝哪边？棒的两端接到哪里？', '#FFD54F', false]
  } else if (step === 1) {
    rt = t >= TL1.SUM ? ['不切割就没有电流：ε = 0（静止 / 沿磁感线移动都不行）', '#EF5350', true]
      : ['观察：棒不动、上下移动时，指针动了吗？', '#FFD54F', false]
  } else if (step === 2) {
    rt = !ui.closed ? ['开关断开：有电动势也没有电流', '#90A4AE', true]
      : ui.moving ? [`v = ${f2(Math.abs(ui.vS))} m/s ⇒ ε = ${mV(ui.emf)} mV、i = ${mA(ui.i)} mA`, '#66BB6A', true]
        : ['棒停住：v = 0 ⇒ ε = 0 ⇒ 指针归零', '#90A4AE', true]
  } else {
    const d = dirCase(ui.moving ? ui.vS : 1, ui.pole)
    if (!ui.moving) rt = ['棒停住：先看清这一组的方向', '#FFD54F', false]
    else if (d.reversed) rt = [`${d.why} ⇒ 电流反向（指针改往另一边）`, '#FFB74D', true]
    else if (d.why === '两者同时改') rt = ['运动方向与磁场方向同时改 ⇒ 电流方向不变', '#66BB6A', true]
    else rt = ['向右切割 · N 上 S 下：记下这个方向（探头偏右）', '#66BB6A', true]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识器材：${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 5 ? (ui.closed ? '● 开关已闭合' : '○ 开关断开') : '按顺序认识 5 处器材', k >= 5 ? '#81C784' : '#90A4AE'],
    ]
  }
  if (step === 1) {
    return [
      [ui.seg === 'vertical' ? '↕ 沿磁感线移动' : '静止不动', '#FFB74D'],
      ['ε = 0', '#90A4AE'],
      ['指针停在 0', '#78909C'],
    ]
  }
  if (step === 2) {
    return [
      [ui.moving ? `v = ${f2(Math.abs(ui.vS))} m/s` : 'v = 0', ui.moving ? '#81C784' : '#90A4AE'],
      [`ε = ${mV(ui.emf)} mV`, '#FFD54F'],
      [`i = ${mA(ui.i)} mA`, '#7DD3FC'],
      [`偏 ${pct(ui.frac)}`, '#A5D6A7'],
    ]
  }
  return [
    [dirTxt(ui.vS) + '切割', ui.moving ? '#81C784' : '#90A4AE'],
    [poleTxt(ui.pole), '#FFD54F'],
    [ui.moving ? (ui.dir > 0 ? '电流：正（右）' : '电流：负（左）') : '无电流', ui.moving ? '#7DD3FC' : '#90A4AE'],
  ]
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow, hlIdx) {
  const G = ecGeom(L, !ui.compact)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], chipsOf(step, ui))

  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci].replace(/\*\*/g, '')}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 10.0, capMaxW), weight: 700 })

  const LG = eiGeom(G)
  topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
  drawStage(ctx, LG, ui, clock, step, hlIdx)
  const legY = Math.min(LG.railBot + 46 * LG.s, G.stageBot - 34)
  drawLegend(ctx, G, legY, ui.closed && Math.abs(ui.vS) > 0.02, ui.seg)
  if (step === 3 && t >= TL3.CONC) drawBanner(ctx, G, '只改一个 → 反向 ｜ 两个同时改 → 不变（方向由运动与磁场共同决定）', '#66BB6A')
  /* 窄屏（手机横屏/竖屏）不画画布内面板：把整幅宽度让给器材，读数看右侧/下方的卡片 */
  if (!ui.compact) drawPanel(ctx, G, step, t, ui)
}

function chipsOf(step, ui) {
  if (step === 0) return [`B = ${f1(B0)} T`, `L = ${f0(L0 * 100)} cm`, `电流计 ${f0(FS * 1000)} mA`, `R总 ${f1(R_TOT)} Ω`]
  if (step === 1) return ['ε = 0', 'i = 0', ui.seg === 'vertical' ? '沿磁感线移动' : '静止', ui.closed ? '● 回路闭合' : '○ 回路断开']
  if (step === 2) {
    return [
      ui.moving ? '● 正在切割' : '○ 停住',
      `v = ${f2(Math.abs(ui.vS))} m/s`,
      `ε = ${mV(ui.emf)} mV`,
      `i = ${mA(ui.i)} mA`,
      `偏 ${pct(ui.frac)}`,
    ]
  }
  return [
    dirTxt(ui.vS),
    poleTxt(ui.pole),
    ui.moving ? (ui.dir > 0 ? '电流 +' : '电流 −') : '无电流',
    `ε = ${mV(ui.emf)} mV`,
  ]
}

/* ==================== React 外壳 ==================== */
function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render({ id: `pal-${type}`, f: 0.4 }, { I: 0, bright: 0.5, frac: 0 })
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function ElectromagneticInductionScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0,
    vSm: 0, nd: 0,
    man: null,          // { on, dir, speed, hold }
    poleMan: null,
    closedMan: null,
    drag: false,
    dragV: 0,
    rodX: -AMP,
    wireColor: '#F44336',
  })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastPt = useRef({ x: 0, t: 0 })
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
      const st = S.current
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      if (!(st.run && st.paused)) st.clock += dt
      if (st.run && !st.paused) {
        st.t += dt
        const dur = DUR[st.step] || 0
        if (st.t >= dur) st.t = dur
      }
      /* 速度平滑（手拖有惯性：0.14 s） */
      const ui0 = stateOf(st.step, st.t, st)
      st.vSm += (ui0.v - st.vSm) * Math.min(1, dt / 0.14)
      /* 指针一阶跟随（真实表头游丝的滞后） */
      const fracT = Math.max(-1.4, Math.min(1.4, (ui0.i) / FS))
      st.nd += (fracT - st.nd) * Math.min(1, dt / 0.09)
      const ui = stateOf(st.step, st.t, st)
      ui.compact = compact
      const done = st.run && st.t >= DUR[st.step]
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
        const hlIdx = st.step === 0 ? (st.t >= TL0.P[0] ? TL0.P.filter((v) => st.t >= v).length - 1 : -1) : -1
        try {
          drawScene(ctx, L, st.step, st.t, ui, st.clock, st.clock * 26, hlIdx)
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (st.run && done && !st.dinged) {
        st.dinged = true
        ding('ok')
      }
      const key = `${st.step}|${done ? 1 : 0}|${st.run ? 1 : 0}|${ui.closed ? 1 : 0}|${ui.pole}|${Math.floor(st.t * 10)}|${st.vSm.toFixed(2)}|${st.nd.toFixed(2)}|${st.man ? (st.man.on ? 1 : 0) : '-'}|${st.drag ? 1 : 0}|${st.rodX.toFixed(1)}`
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
  }, [tab, compact])

  function resetUser(st) {
    st.man = null
    st.poleMan = null
    st.closedMan = null
    st.drag = false
    st.dragV = 0
    st.rodX = -AMP
    st.vSm = 0
    st.nd = 0
  }

  function chooseStep(i) {
    const st = S.current
    st.step = i
    st.t = 0
    st.run = false
    st.dinged = false
    resetUser(st)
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

  const st = S.current
  const step = st.step
  const done = st.run && st.t >= DUR[step]
  const running = st.run && !done
  const paused = running && !!st.paused
  const t = st.t
  const ui = stateOf(step, t, st)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
            cur.paused = false
      resetUser(cur)
    } else if (!cur.paused) {
      cur.paused = true
    } else {
      cur.paused = false
    }
    lastKey.current = ''
    bump()
  }

  /** 手动：扫掠一次 / 停 */
  function toggleMove() {
    const cur = S.current
    if (cur.man && cur.man.on) {
      cur.man = { on: false, dir: cur.man.dir, speed: cur.man.speed, hold: true }
    } else {
      const dir = cur.man ? cur.man.dir : 1
      const speed = cur.man ? cur.man.speed : 0.5
      cur.man = { on: true, dir, speed, hold: false }
      cur.rodX = dir > 0 ? -AMP : AMP
    }
    cur.run = false
    lastKey.current = ''
    ding(cur.man.on ? 'ok' : 'warn')
    bump()
  }
  /** 手动：换速度档 0.25 / 0.5 / 1.0 m/s */
  function cycleSpeed() {
    const cur = S.current
    const base = cur.man ? cur.man.speed : 0.5
    const idx = EI.SPEEDS.indexOf(base)
    const speed = EI.SPEEDS[(idx + 1) % EI.SPEEDS.length]
    const dir = cur.man ? cur.man.dir : 1
    cur.man = { on: true, dir, speed, hold: false }
    cur.rodX = dir > 0 ? -AMP : AMP
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump()
  }
  /** 手动：反向拖动（只改运动方向） */
  function toggleDir() {
    const cur = S.current
    const dir = cur.man ? -cur.man.dir : -1
    const speed = cur.man ? cur.man.speed : 0.5
    cur.man = { on: true, dir, speed, hold: false }
    cur.rodX = dir > 0 ? -AMP : AMP
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump()
  }
  /** 手动：对调磁极 */
  function togglePole() {
    const cur = S.current
    const base = cur.poleMan !== null ? cur.poleMan : (cur.step === 3 ? rodTraj(3, cur.t).pole : 1)
    cur.poleMan = -base
    lastKey.current = ''
    ding('ok')
    bump()
  }
  /** 手动：开关通断 */
  function toggleSwitch() {
    const cur = S.current
    const base = cur.closedMan !== null ? cur.closedMan : (cur.step === 0 ? cur.t >= TL0.SW : true)
    cur.closedMan = !base
    lastKey.current = ''
    ding('ok')
    bump()
  }

  /* 画布：按住导体棒左右拖 = 手拖切割 */
  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = eiGeom(G)
    const ax = LG.rodA.x + cur.rodX * LG.s
    const ay = LG.rodA.y
    const bx = ax + LG.rodLen
    const by = ay - LG.rodSlope
    /* 点到线段距离（命中区 16*s） */
    const vx = bx - ax, vy = by - ay
    const t0 = Math.max(0, Math.min(1, ((dx - ax) * vx + (dy - ay) * vy) / (vx * vx + vy * vy)))
    const px = ax + vx * t0, py = ay + vy * t0
    if (Math.hypot(dx - px, dy - py) > 16 * LG.s) return
    cur.drag = true
    cur.man = null
    cur.dragV = 0
    cur.run = false
    lastPt.current = { x: dx, t: performance.now() }
    lastKey.current = ''
    bump()
  }, [])

  const onCanvasMove = useCallback((e) => {
    const cur = S.current
    if (!cur.drag) return
    if (cur.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const G = ecGeom(L)
    const LG = eiGeom(G)
    const now = performance.now()
    const dUnits = (dx - lastPt.current.x) / LG.s
    const dts = Math.max(0.008, (now - lastPt.current.t) / 1000)
    lastPt.current = { x: dx, t: now }
    cur.rodX = Math.max(-AMP, Math.min(AMP, cur.rodX + dUnits))
    cur.dragV = vFromDrag(dUnits / dts)
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    if (!S.current.drag) return
    S.current.drag = false
    S.current.dragV = 0
    lastKey.current = ''
  }, [])

  const primaryLabel = !st.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  let liveItems
  if (step === 0) {
    liveItems = [
      ['磁感应强度', `${f1(B0)} T`, GOLD_D, 'B'],
      ['有效长度', `${f0(L0 * 100)} cm`, '#1565C0', 'L'],
      ['电流计满偏', `${f0(FS * 1000)} mA`, '#6A1B9A', '表'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['运动情况', ui.seg === 'vertical' ? '沿磁感线' : '静止', '#B26A00', '动'],
      ['电动势', 'ε = 0', '#78909C', 'ε'],
      ['电流', 'i = 0', '#78909C', 'i'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['速度 v', `${f2(Math.abs(ui.vS))} m/s`, ui.moving ? '#2E7D32' : '#78909C', 'v'],
      ['电动势 ε', `${mV(ui.emf)} mV`, ui.moving ? GOLD_D : '#78909C', 'ε'],
      ['电流 i', ui.closed ? `${mA(ui.i)} mA` : '0（断开）', ui.moving ? '#1565C0' : '#78909C', 'i'],
    ]
  } else {
    liveItems = [
      ['运动方向', dirTxt(ui.vS), ui.moving ? '#2E7D32' : '#78909C', '动'],
      ['磁场方向', poleTxt(ui.pole), GOLD_D, 'B'],
      ['电流方向', ui.moving ? (ui.dir > 0 ? '正（右）' : '负（左）') : '无', ui.moving ? '#1565C0' : '#78909C', 'i'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '电磁感应（法拉第实验）'

  if (tab === 2) {
    /* Tab2：共享 BuilderSVG 自由搭建台（1:1 实物）。
       按「Tab2 开工体检」只做改名 + hint 订正：电流表 / 安培表 正名、定值电阻标阻值、滑变全名。 */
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
          <BuilderSVG ref={builderRef} wireColor={st.wireColor} emptyHint="从右侧器材栏拖入「蹄形磁铁」「导体棒」和「灵敏电流计」，再点接线柱连线" />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            purpose="不按现成接法，自己把器材拖进桌面搭电路：导体棒怎么动、指针为什么偏、什么时候不偏，都由你的接法和动作决定。"
            steps={[
              '① 从右侧拖入「蹄形磁铁」放好，再把「导体棒」拖到磁铁两极的缝隙里（棒要横穿缝，不能压在极面上）',
              '② 拖入「灵敏电流计」，点一个接线柱 → 再点另一个接线柱，把棒的 A、B 两端接到电流计的两个柱上（中央零点表，红黑柱接反了只会让指针往另一边偏，不会烧表）',
              '③ 用鼠标按住导体棒在缝里左右拖：指针偏；往回拖，指针改往另一边偏；拖得越快偏得越多',
              '④ 把棒沿磁感线方向（上下）移动、或干脆停住不动：指针不动 —— 没有切割就没有电流',
              '⑤ 串一个「开关」进去，断开后再拖：指针不动（回路不闭合，有电动势也没有电流）',
              '⑥ 想换器材：点器材右上角 ✕ 删掉；点导线会浮出红色 ✕，点它就拆；「重置」清空整张桌面',
            ]}
            hint={`Tab2 的导体棒按「拖动速度 → 电动势」做了教学放大（共享件 CFG.ROD_K = 0.028），拖动时读数在几十毫安、表盘是 ±150 mA，目的是让指针看得清；真实实验里 ε = BLv 只有几十毫伏、电流不到 1 mA，必须用 1 mA 量级的灵敏电流计（Tab1 就按真实量级算：0.25/0.5/1.0 m/s → ${mV(P1.emf)}/${mV(P2.emf)}/${mV(P3.emf)} mV、${mA(P1.i)}/${mA(P2.i)}/${mA(P3.i)} mA）。两处都自洽，规律完全一样：只改运动方向或只换磁极，电流反向；两者同时改，方向不变。`}
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'horseshoeMagnet', name: '蹄形磁铁', icon: <MagnetIcon /> },
              { type: 'conductorRod', name: '导体棒（A·B 两柱）', icon: thumb('conductorRod') },
              { type: 'galvanometer', name: '灵敏电流计（±150 mA 大表）', icon: thumb('galvanometer') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'ammeter', name: '灵敏电流计（小·中央零点）', icon: thumb('ammeter') },
              { type: 'ammeterA', name: '电流表（0.6 A / 3 A）', icon: thumb('ammeterA') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'bulb', name: '灯泡', icon: thumb('bulb') },
              { type: 'resistor5', name: '定值电阻 5 Ω', icon: thumb('resistor5') },
              { type: 'rheostat', name: '滑动变阻器（10 Ω）', icon: thumb('rheostat') },
            ]}
            wireColor={st.wireColor}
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
              data-run={st.run ? '1' : '0'}
              data-v={f2(ui.vS)}
              data-emf={mV(ui.emf)}
              data-i={mA(ui.i)}
              data-needle={f2(ui.needle)}
              data-pole={ui.pole > 0 ? 'up' : 'down'}
              data-closed={ui.closed ? '1' : '0'}
              data-seg={ui.seg}
              data-status={readoutData(step, t, ui).status}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '电磁感应' : '⚡ 电磁感应（法拉第实验）'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '磁生电 · 法拉第实验' : RIGHT_TIP}</div>
              </div>
              {!compact && <span style={styles.badge}>电学 · 实验课</span>}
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
              <div style={styles.manualHint}>手动模式：已改拖动 / 速度 / 极性 / 开关（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
            <div style={styles.ctrlRow}>
              <button
                type="button"
                data-ctrl="move"
                style={{ ...styles.ctrlBtn, ...(ui.moving ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                onClick={toggleMove}
              >
                {ui.moving ? '停住' : '▶ 移动棒'}
              </button>
              <button
                type="button"
                data-ctrl="speed"
                style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }}
                onClick={cycleSpeed}
              >
                v = {f2(st.man ? st.man.speed : 0.5)} m/s
              </button>
              <button
                type="button"
                data-ctrl="dir"
                style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }}
                onClick={toggleDir}
              >
                {st.man && st.man.dir < 0 ? '← 向左拖' : '向右拖 →'}
              </button>
              <button
                type="button"
                data-ctrl="pole"
                style={{ ...styles.ctrlBtn, ...(ui.pole < 0 ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                onClick={togglePole}
              >
                {ui.pole > 0 ? '对调磁极' : 'N 下 S 上'}
              </button>
              <button
                type="button"
                data-ctrl="switch"
                style={{ ...styles.ctrlBtn, ...(ui.closed ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                onClick={toggleSwitch}
              >
                {ui.closed ? '开关闭合' : '开关断开'}
              </button>
            </div>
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

/** 器材栏里蹄形磁铁的小图标（TYPES 里那只 300×340 压进 40×24 会变成一条） */
function MagnetIcon() {
  return (
    <svg width="40" height="24" viewBox="0 0 40 24">
      <path d="M6 5.5 Q1.6 12 6 18.5" stroke="#8A6E52" strokeWidth="3.6" fill="none" />
      <rect x="6" y="1.6" width="32" height="7.4" rx="1.6" fill="#CE504E" />
      <rect x="6" y="15" width="32" height="7.4" rx="1.6" fill="#4F82CF" />
      <g stroke="#8C949C" strokeWidth="1">
        <line x1="16" y1="9.4" x2="16" y2="14.6" />
        <line x1="22" y1="9.4" x2="22" y2="14.6" />
        <line x1="28" y1="9.4" x2="28" y2="14.6" />
      </g>
    </svg>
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
/* 样式（与 HandGeneratorScene / ElectricMotorScene 同一套） */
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