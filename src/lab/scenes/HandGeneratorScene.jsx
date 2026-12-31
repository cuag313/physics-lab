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
  HG, SPEEDS, emfPeak, emfAt, acFreq, reversalsPerSec, currentOf, bulbPoint,
  galvNeedle, ledCurrent, LED_BOARD_R,
} from './handGeneratorModel.js'

/**
 * HandGeneratorScene — 演示手摇发电机（电学第 12 项）
 *
 *   Tab1 📊 实验演示（暗场四步，俯视机器 + 回路）：
 *     ① 认识器材与结构：飞轮 + 摇柄 → 皮带（增速 2 倍）→ N/S 磁极 → 转子线圈 → 两个接线柱
 *     ② 接灵敏电流计慢摇：指针以 0 为中心左右摆 —— 线圈每半圈电流反向一次 ⇒ 交流电
 *     ③ 只接小灯泡改转速：Em = n × 1.0 V，2/4/6 r/s → 灯越摇越亮；亮度看平均功率（≈ 峰值一半）
 *     ④ 两只反接的 LED：交流时交替亮；点「换直流款」（换向器整流）→ 只剩一只亮、亮一倍
 *
 *   物理口径全部来自 handGeneratorModel.js（常量取自 CFG）：
 *     交流 e = Em·sin 2θ、直流（整流）e = Em·|sin 2θ|、Em = n、f = 2n、
 *     灯泡平均功率 = 峰值一半、电流计 50 Ω / 满偏 150 mA、LED 板载 220 Ω。
 *
 *   Tab2 🔧 自己动手：共享 BuilderSVG 自由搭建台（1:1 实物），按「Tab2 开工体检」只做加法与 hint 订正。
 */

/* ==================== 口径（全部由 CFG 派生） ==================== */
const R_GEN = HG.R_GEN                // 0.1 Ω
const V_RS = HG.V_PER_RS              // 1.0 V/(r/s)
const R_BULB = HG.R_BULB              // 48 Ω
const P_BULB = HG.P_BULB              // 0.75 W
const R_GALV = HG.R_GALV              // 50 Ω
const GALV_FS = HG.GALV_FS            // 0.15 A
const VF = HG.VF                       // 2.0 V

const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }
const f0 = (v) => v.toFixed(0)
const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const mA = (i) => (i * 1000).toFixed(1)
const pct = (v) => `${(v * 100).toFixed(0)}%`
const PI = Math.PI

/* 三个转速工作点（不写死读数，全部由模型算） */
const P2 = bulbPoint(2)
const P4 = bulbPoint(4)
const P6 = bulbPoint(6)
const PTS = [P2, P4, P6]
const GAL_I3 = currentOf(emfPeak(3), 'galv')       // 3 r/s 单接电流计的峰值电流
const GAL_P3 = GAL_I3 / GALV_FS
const LED_I6 = ledCurrent(emfPeak(6))              // 6 r/s 单只 LED 的峰值电流

/* ==================== 时间轴 ==================== */
const DUR = [8.6, 9.8, 10.4, 11.0]
const TL0 = { P: [0.6, 1.9, 3.2, 4.5, 5.8], SUM: 7.0 }
const TL1 = { MARKS: [{ t: 1.2, v: 3 }, { t: 7.6, v: 0 }] }
const TL2 = { MARKS: [{ t: 1.0, v: 2 }, { t: 3.8, v: 4 }, { t: 6.6, v: 6 }, { t: 9.6, v: 0 }], ROWS: [1.9, 4.7, 7.5] }
const TL3 = { MARKS: [{ t: 1.0, v: 6 }, { t: 9.8, v: 0 }], DC: 5.4, CONC: 9.0 }

const TOP_TITLE = [
  '① 认识器材与结构：飞轮 + 摇柄 → 皮带（增速 2 倍）→ N/S 磁极 → 转子线圈 → 接线柱',
  '② 接灵敏电流计慢摇：指针以 0 为中心左右摆 ⇒ 线圈每半圈反向一次，是交流电',
  '③ 只接小灯泡改转速：Em = n × 1.0 V，2/4/6 r/s 越来越亮（亮度看平均功率）',
  '④ 两只反接的 LED：交流时交替亮；换向器整流后只剩一只亮，而且亮一倍',
]
const STEPS = [
  { short: '① 认器材' },
  { short: '② 交变电流' },
  { short: '③ 转速·亮度' },
  { short: '④ 交/直流' },
]
const EL_NAMES = ['飞轮与摇柄', '皮带（增速 2 倍）', '磁极 N / S', '转子线圈', '接线柱']

const STEP_CANVAS = [
  [
    '手摇发电机 = 飞轮（大带轮）+ 摇柄 + 皮带 + 小带轮（转子线圈）+ N/S 磁极 + 两个接线柱',
    '皮带增速：飞轮转 1 圈，线圈转 2 圈 ⇒ 电流频率 f = 2n',
    '接线柱把线圈里产生的电流引到外电路；交流款两柱没有固定正负极',
    '能量转化：手摇的机械能 → 电能（灯发光、指针偏转）',
  ],
  [
    `摇到 3 r/s：Em = 3 V，电流峰值 ≈ ${mA(GAL_I3)} mA（满偏 ${pct(GAL_P3)}）`,
    `电流频率 ${acFreq(3)} Hz、每秒反向 ${reversalsPerSec(3)} 次 ⇒ 指针跟着左右摆`,
    '指针以 0 为中心摆：线圈每转过半圈，电流方向就反过来 —— 这就是交流电',
    '摇得越快，摆得越急；6 r/s 时每秒反向 24 次，表针来不及跟，只在 0 附近抖',
  ],
  [
    `转速 2 → 4 → 6 r/s：Em ${f1(P2.Em)} → ${f1(P4.Em)} → ${f1(P6.Em)} V，灯逐级变亮`,
    `峰值电流 ${mA(P2.Ipk)} → ${mA(P4.Ipk)} → ${mA(P6.Ipk)} mA，瞬时功率峰值 ${f0(P6.Ppk * 1000)} mW（= 额定）`,
    `但交流电流大小也在变：平均功率只有 ${f0(P6.Pavg * 1000)} mW ≈ 峰值一半 ⇒ 看着是「半亮」`,
    '结论：E ∝ n（Em = n × 1.0 V），P ∝ n²：4 r/s 的功率是 2 r/s 的 4 倍',
  ],
  [
    `两只反接的 LED 并联：交流 6 r/s 时交替亮，各亮 50%，峰值 ${mA(LED_I6)} mA`,
    '换个方向摇，先亮的那只换人 —— 电流方向决定谁亮',
    '点「换直流款」：换向器整流，电流方向不再变 ⇒ 只有接对方向的那只一直亮',
    '导通时间由 50% 变 100%（每秒 24 次脉动），所以它看起来亮一倍；换向器只改方向、不产生能量',
  ],
]

/* ==================== 文案（六栏） ==================== */
const LESSON = {
  purpose: '认识**电磁感应发电**：线圈在磁场里转动就能产生电流（**机械能 → 电能**）；分清**交流电**与**直流电**，知道**转速**决定电动势大小。',
  principle: [
    '**① 电磁感应**：线圈在磁场中转动、切割磁感线 → 产生感应电动势 e。线圈平面**平行**于磁感线时 e 最大，**垂直**时 e = 0。',
    '**② 交流电**：线圈每转过半圈，电流方向就反向一次（e = Em·sin 2θ）—— 所以指针以 0 为中心左右摆。',
    `**③ 转速决定电动势**：Em = n × ${f1(V_RS)} V（6 r/s ↔ 6 V），摇得越快，切割得越快，电动势越大。`,
    '**④ 换向器 / 二极管**：换向器把交流整流成方向不变的脉动直流；发光二极管只允许电流单向通过 —— 用它就能"看见"电流方向。',
  ].join('\n'),
  apparatus: [
    `**① Tab1**：手摇发电机（飞轮 + 摇柄 + 皮带 + N/S 磁极 + 转子线圈 + 两个接线柱，内阻 ${f1(R_GEN)} Ω）、灵敏电流计（中央零点、满偏 ${f0(GALV_FS * 1000)} mA、内阻 ${f0(R_GALV)} Ω）、小灯泡（6 V / ${P_BULB} W，灯丝 ${f0(R_BULB)} Ω）、两只反接的 LED（板载 ${LED_BOARD_R} Ω 限流）。`,
    '**② Tab2**：同样的器材都在器材栏里（另有直流款手摇发电机、开关、电流表、电压表），自己接线搭电路。',
    '**③ 皮带增速**：飞轮转 1 圈 → 线圈转 2 圈 ⇒ 电流频率 f = 2n。',
    `**④ 量程**：6 r/s 单接电流计峰值 ${mA(currentOf(emfPeak(6), 'galv'))} mA（满偏 ${pct(currentOf(emfPeak(6), 'galv') / GALV_FS)}），不打表。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：依次点亮 **飞轮与摇柄 → 皮带 → 磁极 N/S → 转子线圈 → 接线柱**。',
      '结构：飞轮（大带轮）用皮带带动小带轮，小带轮就是**转子线圈**，夹在 N、S 两个磁极中间。',
      '两个接线柱把线圈里的电流引到外电路：黑、红只是颜色，**交流款没有固定正负极**。',
      '能量转化：手摇做的机械功 → 电能（灯发光、指针偏转）。',
    ],
    [
      '点「▶ 演示」：发电机两个接线柱接**灵敏电流计**，摇柄慢慢摇到 3 r/s。',
      `读峰值：Em = 3 V，电流峰值 ≈ **${mA(GAL_I3)} mA**（满偏的 ${pct(GAL_P3)}），指针以 **0** 为中心左右摆。`,
      `原因：${acFreq(3)} Hz 的交流 ⇒ 每秒反向 ${reversalsPerSec(3)} 次，指针跟着左右摆。`,
      '结论：线圈每转半圈电流反向一次 ⇒ 手摇发电机发出的是**交流电**。',
    ],
    [
      '把电流计换成**小灯泡**（6 V / 0.75 W），转速依次 2 → 4 → 6 r/s。',
      `读数：Em ${f1(P2.Em)} → ${f1(P4.Em)} → ${f1(P6.Em)} V，峰值电流 ${mA(P2.Ipk)} → ${mA(P4.Ipk)} → ${mA(P6.Ipk)} mA。`,
      `功率：瞬时峰值 ${f0(P6.Ppk * 1000)} mW 正好等于额定，但交流平均只有 **${f0(P6.Pavg * 1000)} mW** ⇒ 看起来只有半亮。`,
      '结论：**转速越大，电动势越大，灯越亮**（P ∝ n²：4 r/s 的功率正好是 2 r/s 的 4 倍）。',
    ],
    [
      '把负载换成**两只反接的发光二极管**：并联在发电机两端，方向相反。',
      `交流款摇到 6 r/s：两只管子**交替亮**（每半周换一只，各亮 50%），电流峰值 ${mA(LED_I6)} mA。`,
      '点「换直流款」（换向器整流）：方向不再变，只有**接对方向的那只**一直亮，而且更亮（50% → 100%）。',
      '结论：**二极管单向导电**；换向器只改变电流方向、不产生能量。',
    ],
  ],
  notes: [
    [
      '摇柄要**匀速**摇：忽快忽慢，电动势和灯泡亮度会跟着跳。',
      '皮带不能打滑（本课按不打滑算）：一打滑，线圈转速跟不上飞轮，电动势就偏低。',
      '交流款两个接线柱**没有固定正负极**：接线接反，现象一模一样。',
    ],
    [
      '**慢摇**（2~3 r/s）才看得清指针左右摆；6 r/s 时表针来不及跟，只在 0 附近抖 —— 真实表针也这样。',
      '电流计是**中央零点**表：读数可以向左也可以向右，别当成打表。',
      `⚠ 电流计内阻 ${f0(R_GALV)} Ω，串进回路后电流变小、摆幅变窄，这不是坏了。`,
    ],
    [
      '交流的电流**大小**也在变：灯泡亮度由**平均功率**决定，约为峰值功率的一半。',
      `6 r/s 峰值已是 6 V，平均功率却只有约 ${f2(P6.Pavg)} W ——「峰值达到额定」不等于「看起来满亮」。`,
      '要真正到额定亮度得摇到约 8.5 r/s（本课最多 6 r/s），所以别写「正好额定」。',
    ],
    [
      '两只 LED 必须**一正一反**并联，否则同时亮、同时灭，看不出方向。',
      `真实 LED 必须**串限流电阻**：本课 LED 板板载 ${LED_BOARD_R} Ω，6 V 时约 ${mA(LED_I6)} mA。`,
      '换向器整流后是**脉动直流**（每秒仍有 24 次瞬时为零），不是电池那样的恒定直流。',
    ],
  ],
  conclusion: [
    [
      '线圈在磁场里转动 → 切割磁感线 → 产生感应电动势：**机械能 → 电能**。',
      '发电机 = 磁极 + 线圈（转子）+ 传动（飞轮与皮带）+ 接线柱。',
    ],
    [
      `**交流电**：线圈每半圈电流反向一次；3 r/s 时 f = ${acFreq(3)} Hz、每秒反向 ${reversalsPerSec(3)} 次。`,
      `电流计峰值 ${mA(GAL_I3)} mA，指针以 0 为中心左右摆 —— 这就是交流电的直接证据。`,
    ],
    [
      `Em = n × ${f1(V_RS)} V：2/4/6 r/s → Em ${f1(P2.Em)}/${f1(P4.Em)}/${f1(P6.Em)} V，平均功率 ${f0(P2.Pavg * 1000)}/${f0(P4.Pavg * 1000)}/${f0(P6.Pavg * 1000)} mW。`,
      '交流下亮度看**平均功率**（≈ 峰值的一半）：6 r/s 仍然只有「半亮」。',
    ],
    [
      '二极管单向导电：交流时两只反接 LED **交替亮**；直流款只有一只亮、亮度翻倍。',
      '换向器把交流整流成脉动直流，**只改变方向、不增加能量**。',
    ],
  ],
  primaryIdle: ['▶ 演示：认识器材与结构', '▶ 演示：电流计看交变电流', '▶ 演示：转速决定亮度', '▶ 演示：LED 看交变 / 直流'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：内阻 ${f1(R_GEN)} Ω、Em = n × ${f1(V_RS)} V、灯泡 ${f0(R_BULB)} Ω / ${P_BULB} W、电流计 ${f0(R_GALV)} Ω / 满偏 ${f0(GALV_FS * 1000)} mA、LED 板载 ${LED_BOARD_R} Ω（全部取自 CFG）。交流 e = Em·sin 2θ（θ 为飞轮转角，线圈转速是飞轮 2 倍 ⇒ f = 2n）；换向器整流后 e = Em·|sin 2θ|（脉动直流）。2/4/6 r/s：峰值电流 ${mA(P2.Ipk)}/${mA(P4.Ipk)}/${mA(P6.Ipk)} mA，峰值功率 ${f0(P2.Ppk * 1000)}/${f0(P4.Ppk * 1000)}/${f0(P6.Ppk * 1000)} mW，交流平均功率 ${f0(P2.Pavg * 1000)}/${f0(P4.Pavg * 1000)}/${f0(P6.Pavg * 1000)} mW（峰值一半 ⇒ 6 r/s 只有半亮）。画布上可以直接按住飞轮摇，也可以点开关式按钮换转速 / 换直流款 / 反向摇。`
const FOOT_COMPACT = `口径：Em = n × ${f1(V_RS)} V、灯泡 ${f0(R_BULB)} Ω、电流计 ${f0(R_GALV)} Ω / ${f0(GALV_FS * 1000)} mA。2/4/6 r/s → Em ${f1(P2.Em)}/${f1(P4.Em)}/${f1(P6.Em)} V，平均功率 ${f0(P6.Pavg * 1000)} mW（峰值一半 ⇒ 半亮）。交流 f = 2n；换向器整流只改方向、不增能量。`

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
 * 回路：矩形一圈（左竖边空着回线，右竖边挂用电器），发电机（俯视机器）浮在回路左侧，
 * 两个接线柱从机身下沿引两根短线落到下横线上。
 */
function hgGeom(G) {
  const availTop = G.stageTop + 2
  const availH = G.stageBot - availTop
  const wantW = 356, wantH = 300
  let s = Math.min((G.stageW - 14) / wantW, (availH - 54) / wantH)
  s = Math.max(0.56, Math.min(1.35, s))
  const loopW = wantW * s
  const loopH = wantH * s
  const spanH = loopH + 40 * s
  const contentTop = availTop + Math.max(0, (availH - spanH) / 2)
  const yT = contentTop + 34 * s
  const yB = yT + loopH
  const cx = G.cx - 8
  const xL = cx - loopW / 2
  const xR = cx + loopW / 2
  const midY = (yT + yB) / 2

  const gw = 250 * s, gh = 146 * s
  const gcx = xL + loopW * 0.32
  const gcy = midY - 4 * s
  const gx = gcx - gw / 2, gy = gcy - gh / 2
  const hubR = 46 * s
  const hub = { x: gx + 52 * s, y: gcy }
  const rotorR = 25 * s
  const rotor = { x: gx + 184 * s, y: gcy }
  const poleW = 16 * s, poleH = 62 * s
  const termY = gy + gh - 3 * s
  const leadL = gx + 78 * s, leadR = gx + 182 * s
  return {
    s, loopW, loopH, cx, xL, xR, yT, yB, midY,
    gw, gh, gcx, gcy, gx, gy, hubR, hub, rotorR, rotor, poleW, poleH, termY, leadL, leadR,
    panelX: G.panelX, stageW: G.stageW, stageBot: G.stageBot,
  }
}

/** 电流回路（从发电机右接线柱出发，绕一圈回到左接线柱） */
function hgPath(LG) {
  return [
    { x: LG.leadR, y: LG.termY }, { x: LG.leadR, y: LG.yB },
    { x: LG.xR, y: LG.yB }, { x: LG.xR, y: LG.yT },
    { x: LG.xL, y: LG.yT }, { x: LG.xL, y: LG.yB },
    { x: LG.leadL, y: LG.yB }, { x: LG.leadL, y: LG.termY },
  ]
}

/* ==================== 状态机 ==================== */
function rampList(t, marks, dur = 0.45) {
  let v = 0
  for (let i = 0; i < marks.length; i++) {
    const m = marks[i]
    if (t < m.t) return v
    if (t < m.t + dur) return v + (m.v - v) * smooth((t - m.t) / dur)
    v = m.v
  }
  return v
}

function autoN(step, t) {
  if (step === 0) return 0
  if (step === 1) return rampList(t, TL1.MARKS)
  if (step === 2) return rampList(t, TL2.MARKS)
  return rampList(t, TL3.MARKS)
}

/** 目标转速：手动优先，其次时间轴 */
function targetN(step, t, s) {
  if (s.spin !== null || s.n !== null) {
    const want = s.n !== null ? s.n : 3
    return s.spin === false ? 0 : want
  }
  return autoN(step, t)
}

function stateOf(step, t, s) {
  const n = Math.max(0, Math.min(6, s.nSm))
  const dir = s.dir ?? 1
  const kind = s.kind ?? (step === 3 && t >= TL3.DC ? 'dc' : 'ac')
  const load = ['open', 'galv', 'bulb', 'led'][step]
  const Em = emfPeak(n)
  const th = s.th
  const e = load === 'open' ? 0 : dir * emfAt(kind, n, th)
  const i = currentOf(e, load)
  const pInst = i * i * R_BULB
  const led = ledCurrent(e)
  const ledA = load === 'led' && e > 0 ? led : 0
  const ledB = load === 'led' && e < 0 ? led : 0
  const on = load !== 'open' && n > 0.03
  return {
    n, Em, e, i, th, dir, kind, load, on,
    pInst, pAvg: s.bSm * P_BULB, bright: s.bSm,
    needle: s.needle, needleTarget: galvNeedle(load === 'galv' ? i : 0),
    led, ledA, ledB,
    sign: e > 0 ? 1 : e < 0 ? -1 : 0,
    manual: s.spin !== null || s.n !== null || s.dir !== null || s.kind !== null,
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
    ctx.arc(p.x, p.y, r, 0, PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

/* 顶部胶囊 / 标题 / 图例 */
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

function drawLegend(ctx, G, y1, on, mode) {
  const lx = G.x0 + Math.max(6, (G.stageW - 260) / 2)
  const s1 = mode === 'ac' ? '红点：电流（每半周反向）' : '红点：电流（方向恒定）'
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

/* ==================== 手摇发电机（俯视机器） ==================== */
const COL_N = '#EF5350'
const COL_S = '#42A5F5'

function hlBox(LG, i) {
  const { s, hub, hubR, rotor, rotorR, gy, gh, termY, leadL, leadR, poleW, poleH } = LG
  if (i === 0) return { circ: [hub.x, hub.y, hubR + 9 * s] }
  if (i === 1) {
    const x0 = hub.x + hubR * 0.4
    return { rect: [x0, hub.y - hubR - 6 * s, (rotor.x - rotorR - x0) + 4 * s, (hubR + 6 * s) * 2] }
  }
  if (i === 2) {
    const x0 = rotor.x - rotorR - 8 * s - poleW
    return { rect: [x0 - 4 * s, rotor.y - poleH / 2 - 5 * s, (rotor.x + rotorR + 8 * s + poleW) - x0 + 8 * s, poleH + 10 * s] }
  }
  if (i === 3) return { circ: [rotor.x, rotor.y, rotorR + 7 * s] }
  const top = termY - 12 * s
  return { rect: [leadL - 12 * s, top, (leadR - leadL) + 24 * s, (gy + gh) - top + 6 * s] }
}

function drawGeneratorStage(ctx, LG, ui, clock, step, hlIdx) {
  const { s, gx, gy, gw, gh, hub, hubR, rotor, rotorR, poleW, poleH, termY, leadL, leadR } = LG
  const spinning = ui.n > 0.03

  /* 底座板 */
  rr(ctx, gx, gy, gw, gh, 9 * s)
  const pg = ctx.createLinearGradient(gx, gy, gx, gy + gh)
  pg.addColorStop(0, '#132741'); pg.addColorStop(1, '#0A1526')
  ctx.fillStyle = pg; ctx.fill()
  ctx.strokeStyle = 'rgba(120,170,230,0.30)'; ctx.lineWidth = 1.1; ctx.stroke()
  /* 四角螺栓 */
  for (const [bx, by] of [[gx + 9 * s, gy + 9 * s], [gx + gw - 9 * s, gy + 9 * s], [gx + 9 * s, gy + gh - 9 * s], [gx + gw - 9 * s, gy + gh - 9 * s]]) {
    ctx.beginPath(); ctx.arc(bx, by, 2.2 * s, 0, PI * 2)
    ctx.fillStyle = 'rgba(176,190,197,0.55)'; ctx.fill()
  }

  /* 皮带（先画，压在轮子下面） */
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#8D9AA8'; ctx.lineWidth = 2.6 * s
  ctx.beginPath(); ctx.moveTo(hub.x, hub.y - hubR); ctx.lineTo(rotor.x, rotor.y - rotorR); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(hub.x, hub.y + hubR); ctx.lineTo(rotor.x, rotor.y + rotorR); ctx.stroke()
  ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 0.9 * s
  ctx.beginPath(); ctx.moveTo(hub.x, hub.y - hubR - 1.4 * s); ctx.lineTo(rotor.x, rotor.y - rotorR - 1.4 * s); ctx.stroke()
  ctx.restore()

  /* 飞轮（大带轮）+ 摇柄 */
  ctx.save()
  ctx.translate(hub.x, hub.y)
  ctx.rotate(ui.th)
  ctx.beginPath(); ctx.arc(0, 0, hubR, 0, PI * 2)
  const wg = ctx.createRadialGradient(-hubR * 0.3, -hubR * 0.3, hubR * 0.2, 0, 0, hubR)
  wg.addColorStop(0, '#2C4A6E'); wg.addColorStop(1, '#152B45')
  ctx.fillStyle = wg; ctx.fill()
  ctx.strokeStyle = spinning ? '#7DD3FC' : '#90A4AE'; ctx.lineWidth = 2.2 * s; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, hubR - 7 * s, 0, PI * 2)
  ctx.strokeStyle = 'rgba(144,164,174,0.55)'; ctx.lineWidth = 1.1 * s; ctx.stroke()
  /* 6 个减重孔 */
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * PI * 2
    ctx.beginPath(); ctx.arc(Math.cos(a) * hubR * 0.56, Math.sin(a) * hubR * 0.56, hubR * 0.19, 0, PI * 2)
    ctx.fillStyle = '#08121F'; ctx.fill()
    ctx.strokeStyle = 'rgba(120,170,230,0.35)'; ctx.lineWidth = 0.9 * s; ctx.stroke()
  }
  /* 摇柄 */
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 2.6 * s; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(hubR + 12 * s, 0); ctx.stroke()
  ctx.beginPath(); ctx.arc(hubR + 12 * s, 0, 5.2 * s, 0, PI * 2)
  ctx.fillStyle = '#FFE082'; ctx.fill()
  ctx.strokeStyle = '#0E1A2E'; ctx.lineWidth = 1.1 * s; ctx.stroke()
  ctx.beginPath(); ctx.arc(0, 0, 3.4 * s, 0, PI * 2)
  ctx.fillStyle = '#B0BEC5'; ctx.fill()
  ctx.restore()

  /* 磁极块 */
  const drawPole = (x, isN) => {
    rr(ctx, x, rotor.y - poleH / 2, poleW, poleH, 3 * s)
    const g = ctx.createLinearGradient(x, rotor.y - poleH / 2, x + poleW, rotor.y + poleH / 2)
    g.addColorStop(0, isN ? COL_N : COL_S)
    g.addColorStop(1, isN ? '#B71C1C' : '#0D47A1')
    ctx.fillStyle = g; ctx.fill()
    ctx.strokeStyle = isN ? '#FFCDD2' : '#BBDEFB'; ctx.lineWidth = 1.0 * s; ctx.stroke()
    txt(ctx, isN ? 'N' : 'S', x + poleW / 2, rotor.y + 0.5, { color: '#FFFFFF', fs: 13 * s, weight: 900, align: 'center' })
  }
  drawPole(rotor.x - rotorR - 8 * s - poleW, true)
  drawPole(rotor.x + rotorR + 8 * s, false)

  /* 磁场：N → S（虚线横穿转子） */
  ctx.save()
  ctx.strokeStyle = 'rgba(167,139,250,0.45)'; ctx.lineWidth = 1.0 * s
  ctx.setLineDash([3.0 * s, 2.6 * s])
  for (const k of [-0.62, -0.3, 0.3, 0.62]) {
    const yy = rotor.y + k * rotorR
    ctx.beginPath()
    ctx.moveTo(rotor.x - rotorR - 7 * s, yy)
    ctx.lineTo(rotor.x + rotorR + 7 * s, yy)
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.restore()

  /* 转子线圈：圆盘 + 直径杆（杆与磁场夹角 α = 2θ） */
  ctx.beginPath(); ctx.arc(rotor.x, rotor.y, rotorR, 0, PI * 2)
  ctx.fillStyle = 'rgba(12,24,46,0.85)'; ctx.fill()
  ctx.strokeStyle = 'rgba(144,164,174,0.6)'; ctx.lineWidth = 1.2 * s; ctx.stroke()
  const alpha = 2 * ui.th
  const ex = rotor.x + rotorR * 0.94 * Math.cos(alpha)
  const ey = rotor.y + rotorR * 0.94 * Math.sin(alpha)
  const fx = rotor.x - rotorR * 0.94 * Math.cos(alpha)
  const fy = rotor.y - rotorR * 0.94 * Math.sin(alpha)
  ctx.save()
  ctx.lineCap = 'round'
  ctx.strokeStyle = ui.on ? '#E0E7EF' : '#90A4AE'
  ctx.lineWidth = 4.0 * s
  if (ui.on) { ctx.shadowColor = 'rgba(224,231,239,0.45)'; ctx.shadowBlur = 5 }
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(fx, fy); ctx.stroke()
  ctx.restore()
  for (const [px, py] of [[ex, ey], [fx, fy]]) {
    ctx.beginPath(); ctx.arc(px, py, 2.8 * s, 0, PI * 2)
    ctx.fillStyle = ui.on ? '#FFD54F' : '#78909C'; ctx.fill()
  }
  ctx.beginPath(); ctx.arc(rotor.x, rotor.y, 2.6 * s, 0, PI * 2)
  ctx.fillStyle = '#B0BEC5'; ctx.fill()

  /* 接线柱（黑 a / 红 b）：交流款无固定正负极 */
  const post = (x, y, dark, light) => {
    ctx.save()
    const g = ctx.createLinearGradient(x - 6 * s, y - 6 * s, x + 6 * s, y + 3 * s)
    g.addColorStop(0, light); g.addColorStop(0.5, dark); g.addColorStop(1, dark)
    rr(ctx, x - 6 * s, y - 7 * s, 12 * s, 10 * s, 3 * s)
    ctx.fillStyle = g; ctx.fill()
    ctx.beginPath(); ctx.ellipse(x, y - 7 * s, 6 * s, 2.4 * s, 0, 0, PI * 2)
    ctx.fillStyle = light; ctx.fill()
    ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 0.8; ctx.stroke()
    ctx.restore()
  }
  post(leadL, termY, '#2B2B2B', '#8D9AA8')
  post(leadR, termY, '#C0392B', '#E34B3B')

  /* 标注 */
  const lab = (t, x, y, col, fs) => txt(ctx, t, x, y, { color: col, fs: fs || 8.4 * s, weight: 800, align: 'center' })
  lab('飞轮 + 摇柄', hub.x, hub.y - hubR - 10 * s, '#FFE082')
  lab('皮带', (hub.x + hubR + rotor.x - rotorR) / 2, hub.y - hubR * 0.66, '#CFD8DC', 7.6 * s)
  lab('转子线圈', rotor.x, rotor.y - rotorR - 28 * s, '#E0E7EF', 8.2 * s)
  lab('a', leadL - 11 * s, termY - 3 * s, '#B0BEC5', 9.0 * s)
  lab('b', leadR + 11 * s, termY - 3 * s, '#FF8A80', 9.0 * s)
  const kindTxt = ui.kind === 'dc' ? '手摇发电机（直流款 · 带换向器）' : '手摇发电机（交流款）'
  const kfs = fitFs(ctx, kindTxt, 8.6 * s, gw - 8 * s)
  ctx.save()
  ctx.font = `900 ${kfs}px ${FONT}`
  const kw = ctx.measureText(kindTxt).width + 14 * s
  rr(ctx, gx + gw / 2 - kw / 2, gy + gh + 13 * s - kfs * 0.86, kw, kfs * 1.7, kfs * 0.85)
  ctx.fillStyle = 'rgba(8,16,30,0.92)'; ctx.fill()
  ctx.restore()
  txt(ctx, kindTxt, gx + gw / 2, gy + gh + 13 * s, {
    color: ui.kind === 'dc' ? '#FFB74D' : '#90A4AE', fs: kfs, weight: 900, align: 'center',
  })

  /* ① 认器材：依次高亮 */
  if (hlIdx >= 0) {
    const pulse = 0.5 + 0.5 * Math.sin(clock * 4.2)
    const box = hlBox(LG, hlIdx)
    ctx.save()
    ctx.strokeStyle = hexA('#FFD54F', 0.5 + 0.45 * pulse)
    ctx.lineWidth = 1.9
    ctx.shadowColor = 'rgba(255,213,79,0.8)'; ctx.shadowBlur = 11
    if (box.rect) { rr(ctx, box.rect[0], box.rect[1], box.rect[2], box.rect[3], 9); ctx.stroke() }
    else { ctx.beginPath(); ctx.arc(box.circ[0], box.circ[1], box.circ[2], 0, PI * 2); ctx.stroke() }
    ctx.restore()
    txt(ctx, EL_NAMES[hlIdx], LG.cx, LG.yB + 28 * s, { color: '#FFE082', fs: 9.6 * s, weight: 900, align: 'center' })
  }

  /* 摇动提示 */
  if (!spinning && step === 1) {
    ctx.save()
    ctx.strokeStyle = 'rgba(37,99,235,0.6)'; ctx.lineWidth = 1.4; ctx.setLineDash([4, 4])
    ctx.beginPath(); ctx.arc(hub.x, hub.y, hubR + 11 * s, 0, PI * 2); ctx.stroke()
    ctx.restore()
    txt(ctx, '按住飞轮拖动 或 点「摇起来」', hub.x, hub.y + hubR + 24 * s, { color: '#7DD3FC', fs: 8.0 * s, weight: 800, align: 'center' })
  }
}

/* ==================== 用电器 ==================== */
function drawGalv(ctx, LG, ui) {
  const s = LG.s
  const cx = LG.xR, cy = LG.midY, R = 40 * s
  const frac = Math.max(-1, Math.min(1, ui.needle))
  /* 表盘 */
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, PI * 2)
  const g = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.2, cx, cy, R)
  g.addColorStop(0, '#12263F'); g.addColorStop(1, '#08121F')
  ctx.fillStyle = g; ctx.fill()
  ctx.strokeStyle = '#B0BEC5'; ctx.lineWidth = 2.0 * s; ctx.stroke()
  /* 刻度弧（中央零点，±60°） */
  const a0 = -PI / 2 - 0.62, a1 = -PI / 2 + 0.62
  ctx.strokeStyle = '#8C8471'; ctx.lineWidth = 1.1 * s
  ctx.beginPath(); ctx.arc(cx, cy, R * 0.78, a0, a1); ctx.stroke()
  for (let k = -5; k <= 5; k++) {
    const ang = -PI / 2 + (k / 5) * 0.62
    const r1 = R * (k === 0 ? 0.62 : 0.68), r2 = R * 0.78
    ctx.strokeStyle = k === 0 ? '#ECEFF1' : '#A99C80'
    ctx.lineWidth = k === 0 ? 1.8 * s : 0.9 * s
    ctx.beginPath()
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1)
    ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2)
    ctx.stroke()
  }
  txt(ctx, '0', cx, cy - R * 0.86, { color: '#ECEFF1', fs: 8.0 * s, weight: 900, align: 'center' })
  txt(ctx, '−', cx - R * 0.7, cy - R * 0.5, { color: '#90A4AE', fs: 8.0 * s, weight: 900, align: 'center' })
  txt(ctx, '+', cx + R * 0.7, cy - R * 0.5, { color: '#90A4AE', fs: 8.0 * s, weight: 900, align: 'center' })
  /* 指针 */
  const ang = -PI / 2 + frac * 0.62
  ctx.save()
  ctx.strokeStyle = Math.abs(frac) > 0.94 ? '#FF5252' : '#F4511E'
  ctx.lineWidth = 2.0 * s; ctx.lineCap = 'round'
  ctx.shadowColor = 'rgba(244,81,30,0.6)'; ctx.shadowBlur = 4
  ctx.beginPath(); ctx.moveTo(cx, cy)
  ctx.lineTo(cx + Math.cos(ang) * R * 0.82, cy + Math.sin(ang) * R * 0.82)
  ctx.stroke()
  ctx.restore()
  ctx.beginPath(); ctx.arc(cx, cy, 3.0 * s, 0, PI * 2)
  ctx.fillStyle = '#2B2B2B'; ctx.fill()
  /* 标签与读数 */
  txt(ctx, '灵敏电流计', cx, cy - R - 22 * s, { color: '#CFD8DC', fs: 8.8 * s, weight: 900, align: 'center' })
  txt(ctx, `满偏 ${f0(GALV_FS * 1000)} mA · 中央零点`, cx, cy - R - 11 * s, { color: '#78909C', fs: 7.4 * s, weight: 700, align: 'center' })
  const read = ui.on ? `i = ${mA(ui.i)} mA` : '未摇：i = 0'
  txt(ctx, read, cx, cy + R + 14 * s, { color: ui.on ? '#7DD3FC' : '#78909C', fs: fitFs(ctx, read, 9.6 * s, 160 * s), weight: 900, align: 'center', font: MONO })
}

function drawBulb(ctx, LG, ui) {
  const s = LG.s
  const cx = LG.xR, cy = LG.midY
  const br = clamp01(ui.bright)
  const glassR = 22 * s
  /* 光晕 */
  if (br > 0.02) {
    const glow = ctx.createRadialGradient(cx, cy, glassR * 0.35, cx, cy, glassR * 4.4)
    glow.addColorStop(0, `rgba(255,236,170,${0.55 * br + 0.14})`)
    glow.addColorStop(0.5, `rgba(255,196,80,${0.22 * br})`)
    glow.addColorStop(1, 'rgba(255,180,60,0)')
    ctx.fillStyle = glow
    ctx.beginPath(); ctx.arc(cx, cy, glassR * 4.4, 0, PI * 2); ctx.fill()
  }
  /* 灯座 */
  rr(ctx, cx - 8 * s, cy + glassR * 0.6, 16 * s, 20 * s, 2 * s)
  ctx.fillStyle = '#9AA5AF'; ctx.fill()
  ctx.strokeStyle = '#5A6672'; ctx.lineWidth = 0.9 * s; ctx.stroke()
  ctx.strokeStyle = 'rgba(60,72,86,0.6)'; ctx.lineWidth = 0.7 * s
  for (let k = 0; k < 3; k++) {
    const yy = cy + glassR * 0.6 + 5 * s + k * 5 * s
    ctx.beginPath(); ctx.moveTo(cx - 8 * s, yy); ctx.lineTo(cx + 8 * s, yy); ctx.stroke()
  }
  /* 玻璃泡 */
  ctx.beginPath(); ctx.arc(cx, cy, glassR, 0, PI * 2)
  const gg = ctx.createRadialGradient(cx - glassR * 0.3, cy - glassR * 0.3, glassR * 0.2, cx, cy, glassR)
  gg.addColorStop(0, `rgba(255,${Math.round(240 - 60 * br)},${Math.round(200 - 150 * br)},${0.22 + 0.65 * br})`)
  gg.addColorStop(1, 'rgba(150,190,225,0.16)')
  ctx.fillStyle = gg; ctx.fill()
  ctx.strokeStyle = br > 0.1 ? hexA('#FFD54F', 0.7) : 'rgba(176,190,197,0.7)'
  ctx.lineWidth = 1.3 * s; ctx.stroke()
  /* 灯丝 */
  ctx.save()
  ctx.strokeStyle = br > 0.06 ? `rgb(255,${Math.round(230 - 70 * br)},120)` : '#8D9AA8'
  ctx.lineWidth = 1.5 * s; ctx.lineJoin = 'round'
  if (br > 0.06) { ctx.shadowColor = 'rgba(255,200,90,0.9)'; ctx.shadowBlur = 6 + 8 * br }
  ctx.beginPath()
  ctx.moveTo(cx - 4 * s, cy + glassR * 0.62)
  ctx.lineTo(cx - 4 * s, cy - 2 * s)
  for (let k = 0; k < 3; k++) {
    ctx.lineTo(cx - 4 * s + (k % 2 === 0 ? 8 * s : 0), cy - 2 * s - (k + 1) * 3.2 * s)
  }
  ctx.lineTo(cx + 4 * s, cy + glassR * 0.62)
  ctx.stroke()
  ctx.restore()
  /* 标签 */
  txt(ctx, '小灯泡 6 V / 0.75 W', cx, cy - glassR - 22 * s, { color: '#CFD8DC', fs: 8.6 * s, weight: 900, align: 'center' })
  const pTxt = ui.on ? `平均功率 ${f0(ui.pAvg * 1000)} mW` : '未摇：不发光'
  txt(ctx, pTxt, cx, cy + glassR + 36 * s, { color: ui.on ? '#FFD54F' : '#78909C', fs: fitFs(ctx, pTxt, 9.2 * s, 170 * s), weight: 900, align: 'center' })
}

function drawLedSym(ctx, x, y, size, dir, level, col) {
  const lit = level > 0.03
  ctx.save()
  if (lit) {
    const g = ctx.createRadialGradient(x, y, size * 0.2, x, y, size * 3.4)
    g.addColorStop(0, hexA(col, 0.55 * level + 0.12))
    g.addColorStop(1, hexA(col, 0))
    ctx.fillStyle = g
    ctx.beginPath(); ctx.arc(x, y, size * 3.4, 0, PI * 2); ctx.fill()
  }
  ctx.strokeStyle = lit ? col : '#78909C'
  ctx.fillStyle = lit ? col : '#546E7A'
  ctx.lineWidth = 1.5
  ctx.beginPath(); ctx.moveTo(x - dir * size * 1.9, y); ctx.lineTo(x - dir * size * 0.8, y); ctx.stroke()
  ctx.beginPath(); ctx.moveTo(x + dir * size * 0.62, y); ctx.lineTo(x + dir * size * 1.9, y); ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(x - dir * size * 0.8, y - size * 0.66)
  ctx.lineTo(x - dir * size * 0.8, y + size * 0.66)
  ctx.lineTo(x + dir * size * 0.62, y)
  ctx.closePath(); ctx.fill()
  ctx.beginPath()
  ctx.moveTo(x + dir * size * 0.62, y - size * 0.74)
  ctx.lineTo(x + dir * size * 0.62, y + size * 0.74)
  ctx.stroke()
  ctx.restore()
}

function drawLedBoard(ctx, LG, ui) {
  const s = LG.s
  const cx = LG.xR, cy = LG.midY
  const bw = 120 * s, bh = 86 * s
  rr(ctx, cx - bw / 2, cy - bh / 2, bw, bh, 6 * s)
  ctx.fillStyle = '#26323F'; ctx.fill()
  ctx.strokeStyle = '#3E5468'; ctx.lineWidth = 1.2 * s; ctx.stroke()
  ctx.fillStyle = 'rgba(255,255,255,0.06)'
  rr(ctx, cx - bw / 2 + 3 * s, cy - bh / 2 + 3 * s, bw - 6 * s, 4 * s, 2 * s); ctx.fill()
  const lvA = clamp01(ui.ledA / 0.02)
  const lvB = clamp01(ui.ledB / 0.02)
  drawLedSym(ctx, cx - 14 * s, cy - 14 * s, 9.5 * s, 1, lvA, '#FF7043')
  drawLedSym(ctx, cx + 14 * s, cy + 14 * s, 9.5 * s, -1, lvB, '#66BB6A')
  txt(ctx, 'A', cx - 14 * s, cy - 14 * s - 18 * s, { color: lvA > 0.03 ? '#FFAB91' : '#78909C', fs: 8.4 * s, weight: 900, align: 'center' })
  txt(ctx, 'B', cx + 14 * s, cy + 14 * s + 18 * s, { color: lvB > 0.03 ? '#A5D6A7' : '#78909C', fs: 8.4 * s, weight: 900, align: 'center' })
  txt(ctx, '两只反接的 LED', cx, cy - bh / 2 - 12 * s, { color: '#CFD8DC', fs: 8.6 * s, weight: 900, align: 'center' })
  const sub = ui.kind === 'dc' ? '直流款：只有 A 亮（100% 导通）' : '交流款：A、B 交替亮（各 50%）'
  txt(ctx, sub, cx, cy + bh / 2 + 14 * s, { color: ui.kind === 'dc' ? '#FFB74D' : '#7DD3FC', fs: fitFs(ctx, sub, 8.4 * s, 176 * s), weight: 900, align: 'center' })
}

/** 第 ① 步：右侧摆三件待接的用电器（淡显） */
function drawSpareLoads(ctx, LG) {
  const s = LG.s
  const cx = LG.xR
  const items = [
    ['灵敏电流计', LG.midY - 88 * s],
    ['小灯泡', LG.midY],
    ['双反接 LED', LG.midY + 88 * s],
  ]
  items.forEach(([name, cy], i) => {
    ctx.save()
    ctx.globalAlpha = 0.55
    ctx.beginPath(); ctx.arc(cx, cy, 21 * s, 0, PI * 2)
    ctx.fillStyle = 'rgba(12,24,46,0.7)'; ctx.fill()
    ctx.strokeStyle = 'rgba(144,164,174,0.6)'; ctx.lineWidth = 1.2 * s; ctx.stroke()
    if (i === 0) {
      ctx.strokeStyle = '#78909C'; ctx.lineWidth = 1.2 * s
      ctx.beginPath(); ctx.moveTo(cx, cy + 9 * s); ctx.lineTo(cx, cy - 8 * s); ctx.stroke()
      ctx.beginPath(); ctx.arc(cx, cy, 12 * s, -PI / 2 - 0.6, -PI / 2 + 0.6); ctx.stroke()
    } else if (i === 1) {
      ctx.beginPath(); ctx.arc(cx, cy - 2 * s, 9 * s, 0, PI * 2); ctx.strokeStyle = '#78909C'; ctx.stroke()
      rr(ctx, cx - 4.5 * s, cy + 7 * s, 9 * s, 8 * s, 1.5 * s); ctx.fillStyle = '#78909C'; ctx.fill()
    } else {
      drawLedSym(ctx, cx - 7 * s, cy - 4 * s, 5.0 * s, 1, 0, '#FF7043')
      drawLedSym(ctx, cx + 7 * s, cy + 4 * s, 5.0 * s, -1, 0, '#66BB6A')
    }
    ctx.restore()
    txt(ctx, name, cx, cy + 30 * s, { color: '#90A4AE', fs: 8.2 * s, weight: 800, align: 'center' })
  })
}

/* ==================== 舞台：回路 + 机器 + 用电器 ==================== */
function drawCircuit(ctx, LG, ui, flow) {
  const { s, xL, xR, yT, yB, leadR } = LG
  const path = hgPath(LG)
  const open = ui.load === 'open'
  const on = ui.on && !open
  const wireOn = on ? '#38BDF8' : '#546E7A'

  ctx.save()
  ctx.lineJoin = 'round'; ctx.lineCap = 'round'
  ctx.strokeStyle = wireOn
  ctx.lineWidth = 2.0 + 0.9 * s
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  if (open) ctx.setLineDash([6 * s, 5 * s])
  ctx.beginPath()
  ctx.moveTo(path[0].x, path[0].y)
  for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x, path[i].y)
  ctx.stroke()
  ctx.restore()

  if (!on) return
  const sgn = ui.sign
  dotsAlong(ctx, path, { gap: 24, phase: flow, color: '#FF5252', r: 2.1 * s, alpha: 0.95, rev: sgn < 0 })
  dotsAlong(ctx, path, { gap: 30, phase: flow, color: '#FFD54F', r: 1.7 * s, alpha: 0.85, rev: sgn > 0 })

  /* 电流方向箭头（红）：随瞬时电流反向而翻转 */
  const ac = '#FF8A80'
  const sz = 3.2 * s
  const d = sgn >= 0 ? 1 : -1
  arrowAt(ctx, xL, (yT + yB) / 2, d > 0 ? PI / 2 : -PI / 2, ac, sz)
  arrowAt(ctx, (xL + xR) / 2, yT, d > 0 ? 0 : PI, ac, sz)
  arrowAt(ctx, (leadR + xR) / 2, yB, d > 0 ? PI : 0, ac, sz)
}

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
      tiles: [['峰值 Em', `n × ${f1(V_RS)} V`, gold], ['电流计', `${f0(GALV_FS * 1000)} mA`, blue], ['灯泡', '6 V / 0.75 W', purple]],
      status: k >= 5 ? '✓ 5 处结构认全：飞轮 → 皮带 → 磁极 → 线圈 → 接线柱' : `○ 认识器材与结构（${k} / 5）`,
      col: k >= 5 ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 1) {
    return {
      tiles: [
        ['瞬时电流', ui.on ? `${mA(ui.i)} mA` : '0 mA', ui.on ? blue : grey],
        ['指针偏转', ui.on ? pct(ui.needle) : '0%', ui.on ? gold : grey],
        ['电流频率', `${f0(acFreq(ui.n))} Hz`, ui.on ? purple : grey],
      ],
      status: !ui.on ? '○ 未摇：线圈不转，没有感应电动势' : `● 指针以 0 为中心左右摆：${f0(reversalsPerSec(ui.n))} 次/秒反向 ⇒ 交流电`,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  if (step === 2) {
    const ratio = clamp01(ui.pAvg / P_BULB)
    return {
      tiles: [
        ['转速 n', `${f1(ui.n)} r/s`, ui.on ? green : grey],
        ['峰值 Em', `${f1(ui.Em)} V`, ui.on ? gold : grey],
        ['平均功率', `${f0(ui.pAvg * 1000)} mW`, ui.on ? purple : grey],
      ],
      status: !ui.on ? '○ 未摇：灯不亮' : `● 亮度 ${pct(ratio)}（额定 ${P_BULB} W）：摇得越快越亮`,
      col: ui.on ? '#66BB6A' : '#90A4AE',
    }
  }
  const a = ui.ledA > 0.001, b = ui.ledB > 0.001
  let status
  if (t >= TL3.CONC) status = '二极管单向导电：交流交替亮，直流只亮一只（亮度翻倍）'
  else if (ui.kind === 'dc') status = '● 换向器整流：电流方向不变 ⇒ 只有 A 一直亮，占空比 100%'
  else status = '● 交流：每半周换一只亮，A、B 交替（各 50%）'
  return {
    tiles: [
      ['当前款', ui.kind === 'dc' ? '直流款' : '交流款', ui.kind === 'dc' ? gold : blue],
      ['LED A', a ? `亮 ${mA(ui.ledA)} mA` : '灭', a ? '#FF8A65' : grey],
      ['LED B', b ? `亮 ${mA(ui.ledB)} mA` : '灭', b ? '#A5D6A7' : grey],
    ],
    status,
    col: ui.kind === 'dc' ? '#FFD54F' : '#66BB6A',
  }
}

function headCard(ctx, G, step) {
  const x = G.panelX, y = G.top + 10, w = G.PW, h = 44
  darkPanel(ctx, x, y, w, h)
  const T = '演示手摇发电机'
  txt(ctx, T, x + 12, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, T, 11.0, w - 78), weight: 900 })
  const sub = [
    '认识结构：飞轮 + 皮带 + 磁极 + 线圈 + 接线柱',
    '电流计看交变电流：每半圈反向一次',
    '转速决定电动势：Em = n × 1.0 V',
    '交变 / 直流：二极管与换向器',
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
      { t: '发电机 = 磁极 + 线圈 + 传动 + 接线柱', col: '#CFD8DC' },
      { t: `Em = n × ${f1(V_RS)} V：6 r/s ↔ 6 V`, col: '#FFD54F' },
      { t: '皮带增速：线圈转速 = 飞轮 2 倍 ⇒ f = 2n', col: '#7DD3FC' },
      { t: '能量：机械能 → 电能（电磁感应）', col: '#C4B5FD' },
    ]
  }
  if (step === 1) {
    if (!ui.on) {
      return [
        { t: '线圈不转 ⇒ 没有切割磁感线 ⇒ e = 0', col: '#CFD8DC' },
        { t: '指针停在 0：中央零点表，左右都能偏', col: '#7DD3FC' },
        { t: '摇起来才有电流：发电机靠机械能换电能', col: '#FFD54F' },
      ]
    }
    return [
      { t: `e = Em·sin 2θ，Em = ${f1(ui.Em)} V`, col: '#A5D6A7', big: true },
      { t: `i = e / (${f0(R_GALV)} + ${f1(R_GEN)}) Ω = ${mA(ui.i)} mA`, col: '#7DD3FC' },
      { t: `f = 2n = ${f0(acFreq(ui.n))} Hz，每秒反向 ${f0(reversalsPerSec(ui.n))} 次`, col: '#C4B5FD' },
      { t: '每半圈电流反向一次 ⇒ 指针以 0 为中心左右摆', col: '#FFD54F' },
    ]
  }
  if (step === 2) {
    return [
      { t: `Em = ${f1(ui.Em)} V，峰值 i = ${mA(ui.i)} mA`, col: '#A5D6A7', big: true },
      { t: `P瞬时 = i²R，峰值 ${f0(Math.max(0, ui.pInst) * 1000)} mW`, col: '#7DD3FC' },
      { t: `交流平均功率 ≈ 峰值一半 = ${f0(ui.pAvg * 1000)} mW`, col: '#C4B5FD' },
      { t: 'Em ∝ n ⇒ P ∝ n²：4 r/s 是 2 r/s 的 4 倍', col: '#FFD54F' },
    ]
  }
  return [
    { t: `LED 板：|e| > ${f1(VF)} V 才导通，i = (|e| − ${f1(VF)})/${LED_BOARD_R}`, col: '#A5D6A7', big: true },
    { t: `交流：A、B 各导通 50%（峰值 ${mA(LED_I6)} mA）`, col: '#7DD3FC' },
    { t: '直流（换向器整流）：只有 A，占空比 100%', col: '#FFD54F' },
    { t: '整流只改变方向，平均功率不变（方向对称）', col: '#C4B5FD' },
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

/** 记录表（③）：2 / 4 / 6 r/s 三行，逐行揭示 */
function tableCard(ctx, G, step, t, ui, y) {
  const x = G.panelX, w = G.PW, h = 108
  darkPanel(ctx, x, y, w, h)
  const title = '记录表：只改转速，读 Em 与灯泡功率'
  txt(ctx, title, x + 11, y + 15, { color: '#ECEFF1', fs: fitFs(ctx, title, 8.8, w - 22), weight: 900 })
  const cN = x + 34, cE = x + 104, cI = x + 174, cP = x + 250
  txt(ctx, 'n / r·s⁻¹', cN, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'Em / V', cE, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'i峰 / mA', cI, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  txt(ctx, 'P平均 / mW', cP - 6, y + 34, { color: '#90A4AE', fs: 6.8, weight: 800, align: 'center' })
  ctx.save(); ctx.strokeStyle = 'rgba(144,164,174,0.35)'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(x + 11, y + 40); ctx.lineTo(x + w - 11, y + 40); ctx.stroke(); ctx.restore()

  let shown = 0
  TL2.ROWS.forEach((tt) => { if (t >= tt) shown += 1 })
  PTS.forEach((p, i) => {
    const yy = y + 53 + i * 15
    const on = i < shown
    if (on) {
      rr(ctx, x + 11, yy - 8.8, w - 22, 12.4, 4)
      ctx.fillStyle = 'rgba(255,213,79,0.07)'; ctx.fill()
    }
    txt(ctx, on ? f1(p.n) : '—', cN, yy, { color: on ? '#CFD8DC' : '#546E7A', fs: 8.4, weight: 800, align: 'center', font: MONO })
    txt(ctx, on ? f1(p.Em) : '—', cE, yy, { color: on ? '#FFE082' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f1(p.Ipk * 1000) : '—', cI, yy, { color: on ? '#7DD3FC' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
    txt(ctx, on ? f0(p.Pavg * 1000) : '—', cP - 6, yy, { color: on ? '#C4B5FD' : '#546E7A', fs: 8.4, weight: 900, align: 'center', font: MONO })
  })
  const foot = shown >= 3
    ? `Em ∝ n，P ∝ n²；6 r/s 也只有 ${pct(P6.Pavg / P_BULB)} 亮度`
    : '摇得越快：电动势越大、灯越亮（亮度看平均功率）'
  txt(ctx, foot, x + w / 2, y + 96, { color: shown >= 3 ? '#FFD54F' : '#90A4AE', fs: fitFs(ctx, foot, 7.8, w - 22), weight: 900, align: 'center' })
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
  let rt
  if (step === 0) {
    rt = t >= TL0.SUM ? ['发电机 = 磁极 + 线圈 + 传动 + 接线柱（摇起来才发电）', '#66BB6A', true] : ['观察：飞轮怎么带动线圈？线圈夹在哪里？', '#FFD54F', false]
  } else if (step === 1) {
    if (!ui.on) rt = ['未摇：线圈不转，没有感应电动势（e = 0）', '#90A4AE', true]
    else if (t >= 4.0) rt = [`交流电：指针左右摆（${f0(reversalsPerSec(ui.n))} 次/秒反向）`, '#66BB6A', true]
    else rt = ['观察：摇起来后指针往哪边偏？会不会换边？', '#FFD54F', false]
  } else if (step === 2) {
    rt = !ui.on ? ['未摇：灯不亮', '#90A4AE', true]
      : ui.n >= 5.5 ? [`转速越快越亮，但 6 r/s 平均只有 ${f0(ui.pAvg * 1000)} mW（半亮）`, '#66BB6A', true]
        : [`Em = ${f1(ui.Em)} V，灯在变亮：Em ∝ n`, '#FFD54F', false]
  } else if (ui.manual) {
    rt = ui.kind === 'dc'
      ? [`直流款：只有 A 亮，占空比 100%（${mA(ui.ledA)} mA）`, '#66BB6A', true]
      : [`交流款：A、B 交替亮（各 50%，峰值 ${mA(LED_I6)} mA）`, '#66BB6A', true]
  } else if (t >= TL3.DC) {
    rt = ['换向器整流后：只有接对方向的那只亮，亮度翻倍', '#66BB6A', true]
  } else {
    rt = ['观察：两只反接的 LED 是同时亮还是轮流亮？', '#FFD54F', false]
  }
  resultBox(ctx, G, y, rt[0], rt[1], rt[2])
}

/* ==================== 顶部胶囊 ==================== */
function pillsFor(step, t, ui) {
  if (step === 0) {
    const k = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    return [
      [`认识结构：${k} / 5${k ? ' · ' + EL_NAMES[k - 1] : ''}`, '#FFD54F'],
      [k >= 5 ? '发电机 = 磁极 + 线圈 + 传动 + 接线柱' : '按顺序认识 5 处结构', '#90A4AE'],
    ]
  }
  if (step === 1) {
    const out = [[ui.on ? '● 在摇' : '○ 停住', ui.on ? '#81C784' : '#90A4AE']]
    out.push([`n = ${f1(ui.n)} r/s`, '#FFD54F'])
    if (ui.on) {
      out.push([`i = ${mA(ui.i)} mA`, '#7DD3FC'])
      out.push([`f = ${f0(acFreq(ui.n))} Hz`, '#C4B5FD'])
      out.push([ui.sign > 0 ? '电流 ＋' : ui.sign < 0 ? '电流 −' : '电流 0', '#FF8A80'])
    } else out.push(['指针停在 0', '#90A4AE'])
    return out
  }
  if (step === 2) {
    return [
      [`n = ${f1(ui.n)} r/s`, '#FFD54F'],
      [`Em = ${f1(ui.Em)} V`, '#7DD3FC'],
      [`P平均 = ${f0(ui.pAvg * 1000)} mW`, '#C4B5FD'],
      [`亮度 ${pct(clamp01(ui.pAvg / P_BULB))}`, '#A5D6A7'],
    ]
  }
  const out = [
    [ui.kind === 'dc' ? '直流款（换向器）' : '交流款', ui.kind === 'dc' ? '#FFB74D' : '#7DD3FC'],
    [`LED A：${ui.ledA > 0.001 ? '亮' : '灭'}`, '#FF8A65'],
    [`LED B：${ui.ledB > 0.001 ? '亮' : '灭'}`, '#A5D6A7'],
  ]
  if (ui.kind === 'ac') out.push(['交替亮：50% 占空比', '#90A4AE'])
  else out.push(['单向亮：100% 占空比', '#FFD54F'])
  return out
}

/* ==================== 主绘制 ==================== */
function drawScene(ctx, L, step, t, ui, clock, flow, hlIdx) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, G, TOP_TITLE[step], chipsOf(step, ui))

  const arr = STEP_CANVAS[step]
  const ci = Math.min(arr.length - 1, Math.floor((t / DUR[step]) * arr.length))
  const cap = `▸ ${arr[ci].replace(/\*\*/g, '')}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 10.0, capMaxW), weight: 700 })

  const LG = hgGeom(G)
  topPills(ctx, G, pillsFor(step, t, ui), G.x0 + 2)
  drawCircuit(ctx, LG, ui, flow)
  drawGeneratorStage(ctx, LG, ui, clock, step, hlIdx)
  if (ui.load === 'galv') drawGalv(ctx, LG, ui)
  else if (ui.load === 'bulb') drawBulb(ctx, LG, ui)
  else if (ui.load === 'led') drawLedBoard(ctx, LG, ui)
  else drawSpareLoads(ctx, LG)
  const legY = Math.min(LG.yB + 52 * LG.s, G.stageBot - 34)
  drawLegend(ctx, G, legY, ui.on, ui.kind)
  if (step === 3 && t >= TL3.CONC) drawBanner(ctx, G, '二极管单向导电：交流交替亮 ｜ 换向器整流后只亮一只（方向变、能量不变）', '#66BB6A')
  if (!L.narrow) drawPanel(ctx, G, step, t, ui)
}

/* 顶部数据条（随实时状态变，断电立刻归零） */
function chipsOf(step, ui) {
  if (step === 0) {
    return [`内阻 ${f1(R_GEN)} Ω`, `Em = n × ${f1(V_RS)} V`, `灯泡 ${f0(R_BULB)} Ω`, `电流计 ${f0(GALV_FS * 1000)} mA`]
  }
  if (step === 1) {
    return [
      ui.on ? '● 在摇' : '○ 停住',
      `n = ${f1(ui.n)} r/s`,
      `Em = ${f1(ui.Em)} V`,
      ui.on ? `i = ${mA(ui.i)} mA` : 'i = 0',
      `f = ${f0(acFreq(ui.n))} Hz`,
    ]
  }
  if (step === 2) {
    return [
      `n = ${f1(ui.n)} r/s`,
      `Em = ${f1(ui.Em)} V`,
      `i峰 = ${mA(ui.i)} mA`,
      `P平均 = ${f0(ui.pAvg * 1000)} mW`,
      `亮度 ${pct(clamp01(ui.pAvg / P_BULB))}`,
    ]
  }
  return [
    ui.kind === 'dc' ? '直流款（换向器）' : '交流款',
    `n = ${f1(ui.n)} r/s`,
    `LED A ${ui.ledA > 0.001 ? '亮' : '灭'}`,
    `LED B ${ui.ledB > 0.001 ? '亮' : '灭'}`,
    ui.kind === 'dc' ? '占空比 100%' : '占空比 50%',
  ]
}

/* ==================== React 外壳 ==================== */
function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render({ id: `pal-${type}`, f: 0.4 }, { I: 0, bright: 0.5, frac: 0 })
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function HandGeneratorScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({
    tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0,
    n: null, spin: null, dir: null, kind: null,
    th: 0, nSm: 0, needle: 0, bSm: 0,
    spinOn: false, spinSpeed: 6,
    wireColor: '#F44336',
  })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const dragRef = useRef(false)
  const lastAng = useRef(0)
  const lastT = useRef(0)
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
      /* 转速平滑（手摇有惯性） */
      const want = targetN(s.step, s.t, s)
      s.nSm += (want - s.nSm) * Math.min(1, dt / 0.30)
      s.nSm = Math.max(0, Math.min(6, s.nSm))
      /* 飞轮转角积分（含摇向） */
      const dir = s.dir ?? 1
      s.th += 2 * PI * s.nSm * dir * dt
      if (s.th > PI * 2) s.th -= PI * 2
      if (s.th < 0) s.th += PI * 2
      /* 指针 / 灯丝热惯性（都是真实表头、灯丝该有的滞后） */
      const ui0 = stateOf(s.step, s.t, s)
      s.needle += (ui0.needleTarget - s.needle) * Math.min(1, dt / 0.09)
      const brT = ui0.on ? Math.min(1.6, ui0.pInst / P_BULB) : 0
      s.bSm += (brT - s.bSm) * Math.min(1, dt / 0.13)
      s.flow += dt * (14 + 34 * Math.min(1, Math.abs(ui0.i) / 0.12))
      const ui = stateOf(s.step, s.t, s)
      const done = s.run && s.t >= DUR[s.step]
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
        const hlIdx = s.step === 0 ? (s.t >= TL0.P[0] ? TL0.P.filter((v) => s.t >= v).length - 1 : -1) : -1
        try {
          drawScene(ctx, L, s.step, s.t, ui, s.clock, s.flow, hlIdx)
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.spin === null ? 'a' : s.spin ? 1 : 0}|${s.n === null ? 'a' : s.n}|${s.kind ?? 'a'}|${s.dir ?? 'a'}|${ui.on ? 1 : 0}|${ui.kind}|${Math.floor(s.t * 10)}|${Math.round(s.nSm * 20)}|${Math.round(Math.abs(ui.i) * 2000)}|${Math.round(ui.ledA * 2000)}|${Math.round(ui.ledB * 2000)}`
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
    s.n = null
    s.spin = null
    s.dir = null
    s.kind = null
    s.th = 0
    s.nSm = 0
    s.needle = 0
    s.bSm = 0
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
    S.current.spinOn = false
    setTab(next)
    dragRef.current = false
    if (next === 1) chooseStep(0)
    bump()
  }

  function resetAll() {
    dragRef.current = false
    if (S.current.tab === 2) {
      S.current.spinOn = false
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

  /** 手动：摇起来 / 停 */
  function toggleSpin() {
    const cur = S.current
    const spinning = cur.nSm > 0.05
    cur.spin = !spinning
    if (!cur.spin) cur.n = null
    else if (cur.n === null) cur.n = 3
    cur.run = false
    lastKey.current = ''
    ding(cur.spin ? 'ok' : 'warn')
    bump()
  }
  /** 手动：切转速 2 / 4 / 6 r/s */
  function cycleSpeed() {
    const cur = S.current
    const base = cur.n !== null ? cur.n : 2
    const idx = SPEEDS.indexOf(base)
    cur.n = SPEEDS[(idx + 1) % SPEEDS.length]
    cur.spin = true
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump()
  }
  /** 手动：交流款 / 直流款（换向器） */
  function toggleKind() {
    const cur = S.current
    cur.kind = (cur.kind ?? (cur.step === 3 && cur.t >= TL3.DC ? 'dc' : 'ac')) === 'dc' ? 'ac' : 'dc'
    cur.run = false
    lastKey.current = ''
    ding('ok')
    bump()
  }
  /** 手动：反向摇 */
  function toggleDir() {
    const cur = S.current
    cur.dir = (cur.dir ?? 1) === 1 ? -1 : 1
    lastKey.current = ''
    ding('ok')
    bump()
  }

  /* 画布：按住飞轮拖动 = 手摇 */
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
    const LG = hgGeom(G)
    const d = Math.hypot(dx - LG.hub.x, dy - LG.hub.y)
    if (d > LG.hubR + 26 * LG.s) return
    dragRef.current = true
    lastAng.current = Math.atan2(dy - LG.hub.y, dx - LG.hub.x)
    lastT.current = performance.now()
    cur.spin = true
    if (cur.n === null) cur.n = 3
    cur.run = false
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
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = hgGeom(G)
    const ang = Math.atan2(dy - LG.hub.y, dx - LG.hub.x)
    let d = ang - lastAng.current
    while (d > PI) d -= PI * 2
    while (d < -PI) d += PI * 2
    lastAng.current = ang
    const now = performance.now()
    const dts = Math.max(0.008, (now - lastT.current) / 1000)
    lastT.current = now
    cur.th += d
    const rev = Math.min(6, Math.abs(d) / (2 * PI) / dts)
    cur.n = Math.max(0.5, rev)
    cur.nSm = cur.n
    cur.dir = d >= 0 ? 1 : -1
    cur.spin = true
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    if (!dragRef.current) return
    dragRef.current = false
    S.current.spin = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : (paused ? '▶ 继续演示' : '⏸ 暂停')

  let liveItems
  if (step === 0) {
    liveItems = [
      ['峰值系数', `${f1(V_RS)} V/(r/s)`, GOLD_D, 'Em/n'],
      ['电流计', `${f0(GALV_FS * 1000)} mA`, '#1565C0', '表'],
      ['灯泡', '6 V / 0.75 W', '#6A1B9A', '灯'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['瞬时电流', ui.on ? `${mA(ui.i)} mA` : '0 mA', ui.on ? '#1565C0' : '#78909C', 'i'],
      ['指针偏转', ui.on ? pct(ui.needle) : '0%', GOLD_D, '针'],
      ['电流频率', `${f0(acFreq(ui.n))} Hz`, ui.on ? '#6A1B9A' : '#78909C', 'f'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['转速 n', `${f1(ui.n)} r/s`, ui.on ? '#2E7D32' : '#78909C', 'n'],
      ['峰值 Em', `${f1(ui.Em)} V`, ui.on ? GOLD_D : '#78909C', 'Em'],
      ['平均功率', `${f0(ui.pAvg * 1000)} mW`, ui.on ? '#6A1B9A' : '#78909C', 'P'],
    ]
  } else {
    liveItems = [
      ['当前款', ui.kind === 'dc' ? '直流款' : '交流款', ui.kind === 'dc' ? GOLD_D : '#1565C0', '款'],
      ['LED A', ui.ledA > 0.001 ? `亮 ${mA(ui.ledA)}` : '灭', '#D84315', 'A'],
      ['LED B', ui.ledB > 0.001 ? `亮 ${mA(ui.ledB)}` : '灭', '#2E7D32', 'B'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '演示手摇发电机'

  if (tab === 2) {
    /* Tab2：BuilderSVG 自由搭建台（1:1 实物）。按「Tab2 开工体检」与第一批提交：
       器材栏补直流款、极性表述按交/直流分开、功率文案按平均功率口径订正 */
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label={TAB1}
        tab2Label={TAB2}
        toolbarExtra={(
          <>
            <button
              type="button"
              data-ctrl="t2-spin"
              onClick={() => { S.current.spinOn = !S.current.spinOn; bump() }}
              style={t2Chip(S.current.spinOn, '#16A34A')}
              title="电路接好后按这里，飞轮按右边设定的转速自动转（再按停止）"
            >
              {S.current.spinOn ? '⏸ 停止' : '▶ 摇起来'}
            </button>
            <label style={t2Label}>
              转速
              <input
                type="range" min={0.5} max={6} step={0.5} value={S.current.spinSpeed}
                onChange={(e) => { S.current.spinSpeed = Number(e.target.value); bump() }}
                style={{ width: 108, accentColor: '#2563EB' }}
              />
              <b style={{ minWidth: 44, display: 'inline-block' }}>{S.current.spinSpeed.toFixed(1)} r/s</b>
            </label>
            <span style={{ fontSize: 12, color: '#6B7280' }}>
              {S.current.spinOn
                ? `飞轮 ${S.current.spinSpeed.toFixed(1)} r/s —— 2~3 r/s 慢摇时指针以 0 为中心左右摆得最清楚`
                : '拖器材到桌面 → 点接线柱连线 → 按「摇起来」或按住飞轮拖'}
            </span>
          </>
        )}
      >
        <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, width: '100%' }}>
          <BuilderSVG
            ref={builderRef}
            wireColor={s.wireColor}
            autoSpin={S.current.spinOn}
            spinSpeed={S.current.spinSpeed}
            emptyHint="从右侧器材栏拖入「手摇发电机」和用电器，再点接线柱连线"
          />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            purpose="不按现成接法，自己把器材拖进桌面搭电路：发电机怎么摇、灯泡为什么亮、指针为什么来回摆，都由你的接法决定。"
            steps={[
              '① 从右侧器材栏拖「手摇发电机」和「灵敏电流计」到桌面（点一下也能加进来）',
              '② 点一个接线柱 → 再点另一个接线柱，把发电机和电流计接成一个圈。交流发电机的黑、红柱只是颜色标记，电流方向来回变，没有固定正负极；直流款才是黑负红正',
              '③ 按左上角「▶ 摇起来」：指针以 0 为中心左右对称地摆（线圈每半圈电流反向一次）。2~3 r/s 慢摇能看清指针从左到右来回；6 r/s 时每秒约 12 个周期、换向 24 次，表针来不及跟，就只在 0 附近抖 —— 真实表针也是这样',
              '再按「⏸ 停止」收手；也可以按住飞轮自己绕圈拖，松手后按 30 r/s² 慢慢停',
              '④ 再把「小灯泡（6 V）」串进回路：灯泡亮起来，转速越大越亮；但串上电流计那 50 Ω 后电流变小，摆幅明显变窄',
              '⑤ 换成「手摇发电机（直流）」再摇：换向器把交流整流成方向不变的脉动直流，指针只朝一个方向偏、灯泡亮度稳定（真实换向器输出仍有 24 次/秒的脉动，不是电池那样的恒定直流）',
              '⑥ 想换器材：点器材右上角 ✕ 删掉；点导线会浮出红色 ✕，点它就拆；「重置」清空整张桌面',
            ]}
            hint={`小灯泡灯丝 ${f0(R_BULB)} Ω、额定 ${P_BULB} W：6 r/s 摇起来峰值 6 V，瞬时功率峰值 ${f0(P6.Ppk * 1000)} mW 正好等于额定；但交流的电流大小也在变，一个周期的平均功率只有峰值一半 ≈ ${f0(P6.Pavg * 1000)} mW，所以灯泡看着是「半亮」—— 要真到额定亮度得摇到约 8.5 r/s（本课最多 6 r/s）。再串上 ${f0(R_GALV)} Ω 的灵敏电流计，灯泡平均功率只剩约 0.09 W（约一成），但那台表的指针能看出电流方向在变。发光二极管只允许电流单向通过：交流时两只反接的管子交替发光，换成直流款只有接对方向的那只亮。`}
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'handGenerator', name: '手摇发电机', icon: thumb('handGenerator') },
              { type: 'handGeneratorDC', name: '手摇发电机（直流）', icon: thumb('handGeneratorDC') },
              { type: 'bulb6', name: '小灯泡（6 V）', icon: thumb('bulb6') },
              { type: 'galvanometer', name: '灵敏电流计', icon: thumb('galvanometer') },
              { type: 'diode', name: '发光二极管', icon: thumb('diode') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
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
              data-n={f1(ui.n)}
              data-em={f1(ui.Em)}
              data-i={f2(ui.i)}
              data-kind={ui.kind}
              data-load={ui.load}
              data-needle={f2(ui.needle)}
              data-bright={f2(ui.bright)}
              data-leda={f2(ui.ledA)}
              data-ledb={f2(ui.ledB)}
              data-status={readoutData(step, t, ui).status}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : { fontSize: 16.4, whiteSpace: 'nowrap' }) }}>{compact ? '演示手摇发电机' : '⚡ 演示手摇发电机'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? '磁生电 · 交变电流' : RIGHT_TIP}</div>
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
              <div style={styles.manualHint}>手动模式：已改摇柄 / 转速 / 摇向 / 款型（点「▶ 演示」或切换步骤恢复自动演示）</div>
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
                  data-ctrl="spin"
                  style={{ ...styles.ctrlBtn, ...(ui.n > 0.05 ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleSpin}
                >
                  {ui.n > 0.05 ? '停住' : '摇起来'}
                </button>
                <button
                  type="button"
                  data-ctrl="speed"
                  style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={cycleSpeed}
                >
                  转速 {f1(ui.n > 0.05 ? ui.n : (s.n ?? 2))} r/s
                </button>
                <button
                  type="button"
                  data-ctrl="kind"
                  style={{ ...styles.ctrlBtn, ...(ui.kind === 'dc' ? styles.ctrlOn : null), ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleKind}
                >
                  {ui.kind === 'dc' ? '换交流款' : '换直流款'}
                </button>
                <button
                  type="button"
                  data-ctrl="dir"
                  style={{ ...styles.ctrlBtn, ...(compact ? styles.ctrlBtnCompact : null) }}
                  onClick={toggleDir}
                >
                  {ui.dir > 0 ? '↻ 正向摇' : '↺ 反向摇'}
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

/* Tab2 工具条（与旧版同一套视觉） */
const t2Chip = (on, color = '#2563EB') => ({
  background: on ? color : '#fff',
  color: on ? '#fff' : '#374151',
  border: `1px solid ${on ? color : '#D0D7DE'}`,
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 600,
  cursor: 'pointer',
  whiteSpace: 'nowrap',
})
const t2Label = { display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#374151' }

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
/* 样式（全幅场景画布 + 加宽侧栏，与 ElectricMotorScene / ElectromagnetScene 同一套） */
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