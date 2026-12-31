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
// ── 渲染层：Tab1 标准电路符号（暗场里用浅色墨线，仍是教材符号画法）──
import { symBattery, symBulb, symHalf } from '../render/symbols.js'
import { rr, txt, FONT, MONO, drawGvDarkSpace, hexA } from './shmRig.js'

/**
 * SimpleCircuitScene — 简单电路（电学第 1 项 = 电学篇样板）
 * Tab1: 暗场四步演示（① 认识电路四部分 → ② 通路 → ③ 断路 → ④ 短路警示）
 *       + 画布点击开关可随时手动通断 + 右侧六栏 RichText（useStageLayout / data-mp-keep）
 * Tab2: 自己动手 — BuilderSVG 自由搭建台（1:1 实物器材），保持原样，不动交互与布局
 */

/* ================================================================== */
/* 物理口径（唯一来源：engine/electricLab.js 的 CFG）                    */
/* ================================================================== */
const V_S = CFG.VS.V // 电动势 3.0 V
const R_IN = CFG.VS.r // 内阻 0.1 Ω
const R_BULB = CFG.BULB_R // 灯泡等效电阻 5.0 Ω
const P_RATED = CFG.BULB_RATED // 灯泡额定功率 1.8 W
const I_CLOSED = V_S / (R_BULB + R_IN) // 0.588235 A → 0.59 A
const U_BULB = I_CLOSED * R_BULB // 2.941176 V → 2.94 V
const U_IN = I_CLOSED * R_IN // 0.0588 V
const P_BULB = I_CLOSED * I_CLOSED * R_BULB // 1.7301 W
const BRIGHT = Math.min(1, P_BULB / P_RATED) // 0.9612 → 96%
const I_SHORT = V_S / R_IN // 30 A（危险值，仅作警示）
const SHORT_X = Math.round(I_SHORT / I_CLOSED) // 51 倍

/* ================================================================== */
/* 时间轴（每步 DUR + 各节点，秒；画面为演示节奏，非真实实验计时）         */
/* ================================================================== */
const TL0 = { P: [0.5, 1.7, 2.9, 4.0], SUM: 5.2, CONC: 6.8 }
const DUR0 = 8.2
const TL1 = { GO: 0.4, CLOSE: 0.9, CLOSE1: 1.08, LIT0: 1.1, LIT1: 1.55, CALC: 4.8, CONC: 8.4 }
const DUR1 = 9.8
const TL2 = { GO: 0.4, OPEN: 1.1, OPEN1: 1.26, CALC: 4.2, CONC: 5.8 }
const DUR2 = 7.6
const TL3 = { GO: 0.4, DRAW: 1.4, DRAW1: 2.8, CALC: 5.6, CONC: 8.6 }
const DUR3 = 10.8
const DUR = [DUR0, DUR1, DUR2, DUR3]

const clamp01 = (u) => Math.min(1, Math.max(0, u))

/* ---------------- 音效（失败静默） ---------------- */
let audioCtx = null
function ensureAudio() {
  try {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (AC) audioCtx = new AC()
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume()
  } catch { /* ignore */ }
}
function ding(vol = 1) {
  try {
    ensureAudio()
    if (!audioCtx) return
    const mk = (f, at, dur, g0) => {
      const o = audioCtx.createOscillator()
      const g = audioCtx.createGain()
      o.type = 'sine'
      o.frequency.value = f
      g.gain.setValueAtTime(0.0001, audioCtx.currentTime + at)
      g.gain.exponentialRampToValueAtTime(g0 * vol, audioCtx.currentTime + at + 0.015)
      g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + dur)
      o.connect(g); g.connect(audioCtx.destination)
      o.start(audioCtx.currentTime + at); o.stop(audioCtx.currentTime + at + dur + 0.02)
    }
    mk(1568, 0, 0.12, 0.06)
    mk(2093, 0.08, 0.16, 0.05)
  } catch { /* ignore */ }
}

/* ================================================================== */
/* 状态机：开关闸刀 → 电路状态（通路 / 断路 / 短路）                      */
/*   userSw = null 时按时间轴自动；点击开关后固定为手动值，▶ 演示恢复自动  */
/* ================================================================== */
function leverAt(step, t, userSw) {
  if (userSw !== null) return userSw ? 1 : 0
  if (step === 0) return 0
  if (step === 1) return clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
  if (step === 2) return 1 - clamp01((t - TL2.OPEN) / (TL2.OPEN1 - TL2.OPEN))
  return 1
}
function bridgeAt(step, t) {
  if (step !== 3) return 0
  return clamp01((t - TL3.DRAW) / (TL3.DRAW1 - TL3.DRAW))
}
function stateOf(step, t, userSw) {
  const lever = leverAt(step, t, userSw)
  const on = lever >= 0.999
  const bridge = bridgeAt(step, t)
  const short = on && step === 3 && bridge >= 0.999
  let I = 0, U = 0, P = 0, bright = 0, status = 'open'
  if (on) {
    if (short) {
      I = I_SHORT; U = 0; P = 0; bright = 0; status = 'short'
    } else {
      I = I_CLOSED; U = U_BULB; P = P_BULB
      let ramp = 1
      if (userSw === null) {
        if (step === 1) ramp = clamp01((t - TL1.LIT0) / (TL1.LIT1 - TL1.LIT0))
        else if (step === 3) ramp = 1 - clamp01((t - TL3.DRAW1) / 0.12)
      }
      bright = BRIGHT * ramp
      status = 'closed'
    }
  }
  return { lever, on, bridge, short, I, U, P, bright, status, manual: userSw !== null }
}

/* ================================================================== */
/* 文案（RichText：**加粗** 只给条件 / 关键数值 / 易错词）               */
/* ================================================================== */
const LESSON = {
  purpose: '认识简单电路的四个组成部分，会连接简单电路；观察并区分 **通路、断路、短路** 三种状态，知道电流方向与自由电子移动方向相反。',
  principle: '① **四大组成**：电源（提供电压）、用电器（小灯泡，消耗电能）、开关（控制通断）、导线（连接电路）。\n② **电流的形成**：闭合回路中有电压 → 电荷定向移动形成电流；**电流方向**规定为正电荷定向移动的方向：电源外部 **+ 极 → − 极**；**自由电子**从 − 极 → + 极，与电流方向**相反**。\n③ **闭合电路欧姆定律**：`I = E/(R+r)`，端电压 `U = E − Ir = IR`。本电路 E = 3.0 V、r = 0.1 Ω、灯泡 R = 5.0 Ω → **I ≈ 0.59 A**、**U灯 ≈ 2.94 V**（略小于 3.0 V）。\n④ **三种状态**：**通路**（回路闭合，有电流）；**断路**（某处断开，I = 0）；**短路**（导线直接连通造成电阻极小，电流很大：`I = E/r = 30 A`，会烧坏电源，**现实中严禁**）。',
  apparatus: '① 演示器材（Tab1 电路图）：电池组（E = 3.0 V、r = 0.1 Ω）、小灯泡（额定 3 V / 1.8 W，等效电阻 5.0 Ω）、开关、导线\n② 自己动手（Tab2）：右侧器材栏（电池组、蓄电池、灯泡、开关、电阻、滑变、电流表、电压表），点选或拖到台面、点接线柱连线\n③ 数值口径：`I = E/(R+r) = 3.0/(5.0+0.1) ≈ 0.59 A`，`U灯 = IR ≈ 2.94 V`，`P灯 = UI ≈ 1.73 W`；灯泡亮度 = P/P额 ≈ 96%；短路 `I = E/r = 30 A`\n④ 模型简化：灯泡按 **5.0 Ω 等效电阻恒定**处理，不计灯丝温度系数；短路导线电阻按 0 处理',
}

const STEPS = [
  { short: '① 认识电路' },
  { short: '② 通路' },
  { short: '③ 断路' },
  { short: '④ 短路警示' },
]
const TOP_TITLE = [
  '① 认识简单电路：电源、用电器、开关、导线组成回路',
  '② 通路：闭合开关，回路接通，灯泡发光',
  '③ 断路：开关断开，回路不完整，电流为零',
  '④ 短路警示：导线并接灯泡两端，电流过大烧电源',
]
const CHIPS = [
  ['电池组 E = 3.0 V', 'r = 0.1 Ω', '灯泡 3 V / 1.8 W', '开关断开'],
  [`I = E/(R+r) = ${I_CLOSED.toFixed(2)} A`, `U灯 = IR = ${U_BULB.toFixed(2)} V`, `P灯 = ${P_BULB.toFixed(2)} W`, '灯泡发光'],
  ['开关断开', 'I = 0.00 A', 'U灯 = 0.00 V', '灯泡熄灭'],
  ['短接线 R ≈ 0', `I = E/r = ${I_SHORT.toFixed(0)} A`, 'U灯 = 0.00 V', '现实严禁！'],
]
const RIGHT_TIP = '人教九年级全一册 · 第十五章 电流和电路 · 简单电路'

const STEP_CANVAS = [
  [
    '简单电路由四部分组成：电源（电池组）、用电器（小灯泡）、开关和导线',
    `电源提供电压（E = ${V_S.toFixed(1)} V，内阻 r = ${R_IN.toFixed(1)} Ω）；用电器是小灯泡（3 V / 1.8 W）`,
    '开关控制电路的通断；导线把各元件连接成一个闭合回路（点一下开关可以手动通断）',
    '先认识各元件：开关尚未闭合，暂不读数（后面第②③步再观察通路与断路）',
  ],
  [
    '闭合开关：回路接通，形成通路',
    `电流 I = E/(R+r) = ${V_S.toFixed(1)}/(${R_BULB.toFixed(1)}+${R_IN.toFixed(1)}) ≈ ${I_CLOSED.toFixed(2)} A（串联处处相等）`,
    `小灯泡两端电压 U = IR ≈ ${U_BULB.toFixed(2)} V，略小于电动势 ${V_S.toFixed(1)} V（U = E − Ir）`,
    `灯泡功率 P = UI ≈ ${P_BULB.toFixed(2)} W，接近额定 ${P_RATED.toFixed(1)} W → 灯泡正常发光（亮度约 ${Math.round(BRIGHT * 100)}%）`,
  ],
  [
    '断开开关：回路在某处断开，形成断路',
    '断开处电阻 → ∞ → 电路中电流 I = 0.00 A，灯泡熄灭',
    '灯丝中没有电流通过 → 灯泡两端电压 U = 0.00 V',
    '判断：灯泡亮 ⇔ 回路闭合（通路）；灯泡灭 ⇔ 可能断路或短路',
  ],
  [
    '一根导线直接并接在小灯泡两端（电阻 ≈ 0）→ 电流走“捷径”，不再经过灯泡',
    '灯泡被短接：U灯 = 0.00 V，灯泡熄灭',
    `电源被短路：I = E/r = ${V_S.toFixed(1)}/${R_IN.toFixed(1)} = ${I_SHORT.toFixed(0)} A（约是正常电流的 ${SHORT_X} 倍！）`,
    '短路电流过大，会烧坏电源甚至引发火灾 —— 现实中严禁将电源两极直接短接！',
  ],
]

const STEP_GUIDE = [
  [
    '看左侧：回路上面是**小灯泡**，下面是**电池组**与**开关**，四条边是**导线**（点一下开关可以手动通断）。',
    '按顺序认识四部分：**电源**（电池组 3.0 V）→ **用电器**（小灯泡 3 V / 1.8 W，等效电阻 5.0 Ω）→ **开关**（控制通断）→ **导线**（连接元件）。',
    '看电路图：电源符号**长线是正极（+）、短线是负极（−）**，灯泡是圆圈加叉丝 ⊗，开关“落下”是闭合、“抬起”是断开。',
    '第①步先认识元件、暂不读数；开关稍后在第②步闭合看通路，第③步断开看断路。',
  ],
  [
    '点「▶ 演示」或直接点画面里的开关：开关闸刀落下，**回路接通**（形成通路）。',
    '看导线上的流动：**红色小球 = 电流方向**（电源 + 极 → 开关 → 灯泡 → 回到 − 极）；**黄色小球 = 自由电子**（− 极 → + 极，与电流方向相反）。',
    `读右侧读数：**I = E/(R+r) = 3.0/(5.0+0.1) ≈ ${I_CLOSED.toFixed(2)} A**；**U灯 = IR ≈ ${U_BULB.toFixed(2)} V**（略小于电动势 3.0 V，内阻分去 Ir ≈ ${U_IN.toFixed(2)} V）。`,
    `灯泡功率 **P = UI ≈ ${P_BULB.toFixed(2)} W**，接近额定 ${P_RATED.toFixed(1)} W → 灯泡正常发光；串联电路中电流处处相等。`,
  ],
  [
    '点「▶ 演示」：开关从闭合状态**抬起断开**。',
    '观察：导线上的红、黄小球**全部停住**（电流为零）；灯泡光晕**熄灭**；读数归零。',
    '开关处断开后电阻 → ∞，**I = 0.00 A、U灯 = 0.00 V**，灯泡两端没有电压。',
    `对比第 ② 步：通路 I = ${I_CLOSED.toFixed(2)} A、U = ${U_BULB.toFixed(2)} V、灯亮；断路 I = 0、U = 0、灯灭 —— 判断电路状态要看**回路是否闭合、有无电流**。`,
  ],
  [
    '点「▶ 演示」：开关保持闭合（先确认此刻是通路，读数 I ≈ 0.59 A）。',
    '约 1.4 s 起，一根导线从灯泡左侧接线点**跨过灯泡接到右侧接线点**（并接在灯泡两端），电阻近似为 0。',
    `电流走“捷径”不再经过灯泡：**U灯 = 0.00 V**，灯泡熄灭；电源电流变成 **I = E/r = 3.0/0.1 = ${I_SHORT.toFixed(0)} A**，画面红色警示。`,
    '**短路会使导线和电源剧烈发热，烧坏电源甚至引发火灾 —— 现实中绝对禁止！** 点一下开关断开就能切断短路电流。',
  ],
]

const STEP_NOTES = [
  [
    '简单电路的四个组成部分：**电源、用电器、开关、导线**，缺一不能构成完整回路。',
    '电源提供的是**电压**而不是“电流”；电流由电压和电阻共同决定（I = U/R）。',
    '电路图关键是元件的**符号、连接关系与通断状态**，不要只看外形像不像。',
  ],
  [
    '**电流方向**规定为正电荷定向移动的方向：电源外部从 **+ 极 → − 极**；**自由电子**的实际移动方向与它**相反**（− 极 → + 极）。',
    `干电池、电池组有内阻 r，闭合时**端电压 U = E − Ir** 略小于电动势（本电路 ${V_S.toFixed(1)} V → ${U_BULB.toFixed(2)} V），不能说“端电压 = 电源电压”。`,
    '灯泡亮说明有电流且功率足够；灯泡“不亮”还可能是短路或实际功率太小，不能只凭灯灭就断定没有电流。',
  ],
  [
    '断路：电路某处断开（开关断开、导线松脱、灯丝烧断）→ **I = 0**，断口两端电压等于电源电压。',
    '通路与断路的关键区别是**回路是否闭合、有无电流**，而不是单看灯泡亮不亮。',
    '连接电路时开关应当**断开**，检查无误后再闭合开关。',
  ],
  [
    '**严禁把电源两极直接短接！** 本演示只用于说明短路危害，真实实验中绝不能尝试。',
    '短路电流 `I = E/r` 由**电动势和内阻**决定，与用电器无关；干电池内阻很小，所以短路电流极大（30 A）。',
    '灯泡被短接（用电器短路）：**U灯 = 0、灯泡不亮**，但电路其他部分可能仍有电流。',
    '短路时导线和电源剧烈发热，可能烧毁电源与导线绝缘层甚至引起火灾；遇到短路应**立即断开开关**。',
  ],
]

const CONCLUSION = [
  '简单电路由**电源、用电器、开关、导线**四部分组成；电路有**通路、断路、短路**三种状态。本电路 E = 3.0 V、r = 0.1 Ω、灯泡等效电阻 R = 5.0 Ω；第①步先认识元件，闭合/断开开关后的读数见第②③步。',
  `**通路**（开关闭合）：回路完整，有电流通过。**I = E/(R+r) = 3.0/(5.0+0.1) ≈ ${I_CLOSED.toFixed(2)} A**，**U灯 = IR ≈ ${U_BULB.toFixed(2)} V**，**P灯 = UI ≈ ${P_BULB.toFixed(2)} W**（额定 ${P_RATED.toFixed(1)} W，亮度约 ${Math.round(BRIGHT * 100)}%）。电源外部电流方向 + 极 → − 极，自由电子方向相反。`,
  '**断路**（开关断开）：回路不完整，**I = 0.00 A**，**U灯 = 0.00 V**，灯泡熄灭。判断电路状态要看回路是否闭合、有无电流，不能只凭“灯灭”。',
  `**短路警示**：导线并接灯泡两端（R ≈ 0）→ 灯泡被短接，**U灯 = 0、灯泡不亮**；电源短路电流 **I = E/r = 3.0/0.1 = ${I_SHORT.toFixed(0)} A**（约为正常电流的 ${SHORT_X} 倍），会烧坏电源 —— **现实中严禁！** 遇到短路应立即断开开关。`,
]

/* ================================================================== */
/* 画布辅助（暗场卡片，与 SimpleHarmonicMotionScene 同一套）             */
/* ================================================================== */
function darkPanel(ctx, x, y, w, h, r = 11) {
  rr(ctx, x, y, w, h, r)
  ctx.fillStyle = 'rgba(16,26,44,0.90)'; ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.13)'; ctx.lineWidth = 1.1; ctx.stroke()
}

function fitFs(ctx, text, fs, maxW, font = FONT) {
  ctx.save(); ctx.font = `800 ${fs}px ${font}`
  const tw = ctx.measureText(text).width
  ctx.restore()
  return tw > maxW ? Math.max(5.6, (fs * maxW) / tw) : fs
}

function drawTopBar(ctx, L, G, title, chips) {
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  txt(ctx, title, L.left + 16, L.top + 22, { color: '#FFFFFF', fs: 14.0, weight: 900 })
  ctx.restore()
  let cx = L.left + 16
  const cy = L.top + 44
  const maxX = G.panelX - 10
  ctx.save()
  chips.forEach((s) => {
    ctx.font = `800 9.4px ${FONT}`
    const tw = ctx.measureText(s).width + 18
    if (cx + tw > maxX) return
    rr(ctx, cx, cy - 10, tw, 20, 10)
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill()
    ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 1; ctx.stroke()
    txt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: 9.4, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.restore()
}

/** 顶部标签条（画在舞台上方留白带里，不压住器材） */
function topPills(ctx, G, items, startX) {
  let x = startX
  const y = G.stageTop - 15
  items.forEach(([t, col]) => {
    ctx.save(); ctx.font = `800 8.2px ${FONT}`
    const w = ctx.measureText(t).width + 16
    ctx.restore()
    if (x + w > G.panelX - 8) return
    rr(ctx, x, y - 8, w, 16, 8)
    ctx.fillStyle = hexA(col, 0.15); ctx.fill()
    ctx.strokeStyle = hexA(col, 0.55); ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, t, x + 8, y + 0.4, { color: col, fs: 8.2, weight: 800 })
    x += w + 6
  })
}

function resultBox(ctx, x, y, w, h, text, { col = '#FFD54F', on = true, fs = 9.4 } = {}) {
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = on ? hexA(col, 0.16) : 'rgba(255,255,255,0.05)'; ctx.fill()
  ctx.strokeStyle = on ? hexA(col, 0.7) : 'rgba(255,255,255,0.12)'; ctx.lineWidth = on ? 1.4 : 1; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: on ? col : '#607D8B', fs: fitFs(ctx, text, fs, w - 14), weight: 900, align: 'center' })
}

/** 带标题 + 若干行的暗场卡；lines 可含 { t, col, fs, mono, big } */
function linesCard(ctx, x, y, w, title, lines, { lh = 13.6, titleCol = '#FFD54F' } = {}) {
  const h = 22 + lines.length * lh + 5
  darkPanel(ctx, x, y, w, h)
  txt(ctx, title, x + 11, y + 14, { color: titleCol, fs: 9.6, weight: 900 })
  lines.forEach((ln, i) => {
    const o = typeof ln === 'string' ? { t: ln } : ln
    const fs0 = o.fs || 8.5
    const fs = fitFs(ctx, o.t, fs0, w - 22, o.mono ? MONO : FONT)
    txt(ctx, o.t, x + 11, y + 28.5 + i * lh, { color: o.col || '#CFD8DC', fs, weight: o.big ? 900 : 700, font: o.mono ? MONO : FONT })
  })
  return h
}

/* ================================================================== */
/* 舞台几何（画布 = 左侧暗场舞台 + 右侧 300 px 读数栏）                   */
/* ================================================================== */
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
  const cy = (stageTop + stageBot) / 2 + 10
  const loopW = Math.max(200, Math.min(stageW - 24, L.narrow ? 420 : 318))
  const loopH = Math.round(loopW * 0.54)
  const s = Math.max(0.78, Math.min(1.15, loopW / 310))
  const xL = cx - loopW / 2
  const xR = cx + loopW / 2
  const yT = cy - loopH / 2
  const yB = cy + loopH / 2
  const hBulb = symHalf('bulb', s)
  const hBat = symHalf('battery', s, 2)
  const hSw = symHalf('switch', s)
  const bulbX = cx
  const battX = xL + loopW * 0.30
  const swX = xR - loopW * 0.27
  const brA = bulbX - hBulb - 14 * s
  const brB = bulbX + hBulb + 14 * s
  return {
    PW: pw, narrow: !!L.narrow, panelX, x0, stageRight, stageTop, stageBot, stageW, cx, cy, loopW, loopH, s,
    xL, xR, yT, yB, bulbX, battX, swX, hBulb, hBat, hSw, brA, brB,
    top: L.top, bottom: L.bottom, left: L.left, right: L.right, W: L.W, H: L.H,
  }
}

/** 点在开关上？（设计坐标） */
function hitSwitch(G, dx, dy) {
  return Math.abs(dx - G.swX) <= G.hSw + 12 * G.s && Math.abs(dy - G.yB) <= 26 * G.s
}

/* ================================================================== */
/* 舞台绘制                                                           */
/* ================================================================== */
function arrowHead(ctx, x, y, dir, color, size) {
  const a = dir === 'r' ? 0 : dir === 'l' ? Math.PI : dir === 'u' ? -Math.PI / 2 : Math.PI / 2
  ctx.save()
  ctx.translate(x, y); ctx.rotate(a)
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.moveTo(size, 0); ctx.lineTo(-size * 0.8, -size * 0.72); ctx.lineTo(-size * 0.8, size * 0.72)
  ctx.closePath(); ctx.fill()
  ctx.restore()
}

function pathLen(pts) {
  let L = 0
  for (let i = 0; i < pts.length - 1; i += 1) L += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y)
  return L
}
function samplePath(pts, d, reverse = false) {
  const total = pathLen(pts)
  let rem = reverse ? ((total - (d % total)) % total + total) % total : ((d % total) + total) % total
  for (let i = 0; i < pts.length - 1; i += 1) {
    const a = pts[i], b = pts[i + 1]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (rem <= len) {
      const u = len > 0 ? rem / len : 0
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }
    }
    rem -= len
  }
  return pts[pts.length - 1]
}
function drawDots(ctx, pts, { phase, speed, gap, color, r, alpha = 1, reverse = false }) {
  const total = pathLen(pts)
  const n = Math.max(6, Math.round(total / gap))
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = color
  for (let i = 0; i < n; i += 1) {
    const p = samplePath(pts, phase * speed + (i * total) / n, reverse)
    ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill()
  }
  ctx.restore()
}

/** 开关符号（单刀单掷，frac 0=断开 … 1=闭合，中间值为闸刀动画） */
function drawSwitchSym(ctx, x, y, frac, s, ink) {
  const half = 16 * s
  const lift = 13 * s
  ctx.save()
  ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.lineCap = 'round'; ctx.lineWidth = 1.9 * s
  const fx = clamp01(frac)
  const tipX = x + half - 3 * s * (1 - fx)
  const tipY = y - lift * (1 - fx)
  ctx.beginPath(); ctx.moveTo(x - half, y); ctx.lineTo(tipX, tipY); ctx.stroke()
  ctx.beginPath(); ctx.arc(x - half, y, 2.1 * s, 0, Math.PI * 2); ctx.fill()
  ctx.beginPath(); ctx.arc(x + half, y, 2.2 * s, 0, Math.PI * 2); ctx.fill()
  ctx.restore()
}

/** 短接线（跨过灯泡的拱形导线），bridge 0..1 为画出进度 */
function drawBridge(ctx, G, bridge, short, clock) {
  if (bridge <= 0) return
  const { brA, brB, yT, bulbX, s } = G
  const p0 = { x: brB, y: yT }
  const p2 = { x: brA, y: yT }
  const p1 = { x: bulbX, y: yT - 46 * s }
  const pt = (u) => ({
    x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * p1.x + u * u * p2.x,
    y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * p1.y + u * u * p2.y,
  })
  const N = 44
  const n = Math.max(1, Math.round(N * clamp01(bridge)))
  ctx.save()
  ctx.lineCap = 'round'; ctx.lineJoin = 'round'
  ctx.strokeStyle = '#FF5252'
  ctx.lineWidth = (short ? 3.2 : 2.8) * s
  if (short) {
    ctx.shadowColor = 'rgba(255,82,82,0.9)'
    ctx.shadowBlur = 10 + 8 * Math.abs(Math.sin(clock * 9))
  }
  ctx.beginPath()
  for (let i = 0; i <= n; i += 1) {
    const p = pt(i / N)
    if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y)
  }
  ctx.stroke()
  ctx.restore()
  if (bridge > 0.3) {
    txt(ctx, '短接线（R ≈ 0）', bulbX, yT - 58 * s, { color: short ? '#FF8A80' : '#EF9A9A', fs: fitFs(ctx, '短接线（R ≈ 0）', 8.4, G.loopW - 20), weight: 900, align: 'center' })
  }
}

/** 舞台底部横幅（①② 结果 / 短路警示） */
function stageBanner(ctx, G, text, col, strong = true) {
  const x = G.x0 + 2
  const w = G.stageW - 4
  const h = 26
  const y = G.stageBot - h
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = hexA(col, strong ? 0.2 : 0.08); ctx.fill()
  ctx.strokeStyle = hexA(col, strong ? 0.85 : 0.35); ctx.lineWidth = strong ? 1.5 : 1; ctx.stroke()
  txt(ctx, text, x + w / 2, y + h / 2 + 0.5, { color: strong ? col : '#78909C', fs: fitFs(ctx, text, 9.2, w - 16), weight: 900, align: 'center' })
}

function drawStage(ctx, G, step, t, ui, clock) {
  const { xL, xR, yT, yB, s, bulbX, battX, swX, hBulb, hBat, hSw, brA, brB, loopW, loopH } = G
  const on = ui.on
  const short = ui.short
  const wireOn = on ? '#38BDF8' : '#546E7A'
  const inkOn = on ? '#E6EEF5' : '#90A4AE'
  const wireLw = 2.0 + 0.9 * s

  /* ── 顶部药丸 ── */
  let pills
  if (step === 0) {
    const hl = t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length : 0
    pills = [[`认识器材：${hl} / 4 部分`, '#FFD54F'], [`开关${ui.on ? '闭合' : '断开'}`, ui.on ? '#81C784' : '#90A4AE']]
  } else if (step === 1) {
    pills = [['闭合开关 → 通路', '#66BB6A'], [`I = E/(R+r) = ${I_CLOSED.toFixed(2)} A`, '#64B5F6'], [`U灯 = IR = ${U_BULB.toFixed(2)} V`, '#FFD54F']]
  } else if (step === 2) {
    pills = [['开关断开 → 断路', '#90A4AE'], ['I = 0.00 A', '#B0BEC5'], ['灯泡不亮', '#B0BEC5']]
  } else {
    pills = [['短路警示（现实严禁）', '#FF8A80'], [`I = E/r = ${I_SHORT.toFixed(0)} A`, '#FF8A80'], ['U灯 = 0.00 V · 灯泡灭', '#FF8A80']]
  }
  topPills(ctx, G, pills, G.x0 + 2)

  /* ── 导线（发光蓝 / 断电灰；短路时被短接的内段变暗）── */
  ctx.save()
  ctx.strokeStyle = wireOn
  ctx.lineWidth = wireLw
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  if (on) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  // 左侧：上边左段 → 左边 → 下边左段（到电源 − 极）
  ctx.moveTo(brA, yT); ctx.lineTo(xL, yT); ctx.lineTo(xL, yB); ctx.lineTo(battX - hBat, yB)
  // 下边中段（电源 + 极 → 开关左端）
  ctx.moveTo(battX + hBat, yB); ctx.lineTo(swX - hSw, yB)
  // 下边右段 → 右边 → 上边右段
  ctx.moveTo(swX + hSw, yB); ctx.lineTo(xR, yB); ctx.lineTo(xR, yT); ctx.lineTo(brB, yT)
  ctx.stroke()
  ctx.restore()
  // 上边灯泡两侧的内段（短路时被旁路，不通过电流）
  ctx.save()
  ctx.strokeStyle = short ? '#546E7A' : wireOn
  ctx.lineWidth = wireLw
  ctx.lineCap = 'round'
  if (on && !short) { ctx.shadowColor = 'rgba(56,189,248,0.75)'; ctx.shadowBlur = 7 }
  ctx.beginPath()
  ctx.moveTo(brA, yT); ctx.lineTo(bulbX - hBulb - 1, yT)
  ctx.moveTo(bulbX + hBulb + 1, yT); ctx.lineTo(brB, yT)
  ctx.stroke()
  ctx.restore()

  /* ── 电流路径（短线走拱桥）── */
  let flowPts = null
  if (on) {
    if (short) {
      const arc = []
      const p0 = { x: brB, y: yT }, p2 = { x: brA, y: yT }, p1 = { x: bulbX, y: yT - 46 * s }
      for (let i = 0; i <= 16; i += 1) {
        const u = i / 16
        arc.push({
          x: (1 - u) * (1 - u) * p0.x + 2 * (1 - u) * u * p1.x + u * u * p2.x,
          y: (1 - u) * (1 - u) * p0.y + 2 * (1 - u) * u * p1.y + u * u * p2.y,
        })
      }
      flowPts = [
        { x: battX + hBat, y: yB }, { x: xR, y: yB }, { x: xR, y: yT }, { x: brB, y: yT },
        ...arc,
        { x: xL, y: yT }, { x: xL, y: yB }, { x: battX - hBat, y: yB },
      ]
    } else {
      flowPts = [
        { x: battX + hBat, y: yB }, { x: xR, y: yB }, { x: xR, y: yT }, { x: xL, y: yT },
        { x: xL, y: yB }, { x: battX - hBat, y: yB },
      ]
    }
    const sp = (short ? 3.4 : 1) * 34
    // 自由电子（黄点，逆着电流方向）
    drawDots(ctx, flowPts, { phase: clock, speed: sp, gap: 26, color: '#FFD54F', r: 1.7, alpha: 0.9, reverse: true })
    // 电流（红点，+极出发经外电路回到 − 极）
    drawDots(ctx, flowPts, { phase: clock, speed: sp, gap: 26, color: '#FF5252', r: 2.4 })
    // 静态方向箭头（画在回路外侧，帮助静态截图也能看出方向）
    const ac = '#FF8A80'
    arrowHead(ctx, (xL + battX - hBat) / 2, yB + 9, 'r', ac, 3.6)
    arrowHead(ctx, (battX + hBat + swX - hSw) / 2, yB + 9, 'r', ac, 3.6)
    arrowHead(ctx, (swX + hSw + xR) / 2, yB + 9, 'r', ac, 3.6)
    arrowHead(ctx, xR + 9, (yT + yB) / 2, 'u', ac, 3.6)
    arrowHead(ctx, (xR + (short ? brB : bulbX + hBulb)) / 2, yT - 9, 'l', ac, 3.6)
    arrowHead(ctx, ((short ? brA : bulbX - hBulb) + xL) / 2, yT - 9, 'l', ac, 3.6)
    arrowHead(ctx, xL - 9, (yT + yB) / 2, 'd', ac, 3.6)
  }

  /* ── 短接线 ── */
  if (step === 3) drawBridge(ctx, G, ui.bridge, short, clock)

  /* ── 灯泡辉光 + 符号 ── */
  if (ui.bright > 0.02) {
    const R = (26 + 24 * ui.bright) * s
    const gg = ctx.createRadialGradient(bulbX, yT, 1, bulbX, yT, R)
    gg.addColorStop(0, `rgba(255,236,140,${0.9 * ui.bright})`)
    gg.addColorStop(0.5, `rgba(255,200,80,${0.38 * ui.bright})`)
    gg.addColorStop(1, 'rgba(255,200,80,0)')
    ctx.fillStyle = gg
    ctx.beginPath(); ctx.arc(bulbX, yT, R, 0, Math.PI * 2); ctx.fill()
    ctx.save()
    ctx.strokeStyle = `rgba(255,224,130,${0.6 * ui.bright})`
    ctx.lineWidth = 1.4; ctx.lineCap = 'round'
    for (let i = 0; i < 8; i += 1) {
      const a = (i * Math.PI) / 4 + 0.35
      const r0 = 16 * s, r1 = (19 + 5 * ui.bright) * s
      ctx.beginPath()
      ctx.moveTo(bulbX + Math.cos(a) * r0, yT + Math.sin(a) * r0)
      ctx.lineTo(bulbX + Math.cos(a) * r1, yT + Math.sin(a) * r1)
      ctx.stroke()
    }
    ctx.restore()
  }
  symBulb(ctx, bulbX, yT, {
    scale: s,
    ink: on && !short ? '#FFE082' : inkOn,
    fill: ui.bright > 0.15 ? 'rgba(255,213,79,0.32)' : '#0E1A2E',
  })

  /* ── 电源（+ 在右，− 在左）与开关 ── */
  symBattery(ctx, battX, yB, { n: 2, scale: s, ink: inkOn })
  drawSwitchSym(ctx, swX, yB, ui.lever, s, on ? '#FFE082' : inkOn)

  /* ── 标注 ── */
  const hiOn = step === 0 && t >= TL0.P[0]
  const hiIdx = hiOn ? TL0.P.filter((v) => t >= v).length - 1 : -1
  const labBatt = hiIdx >= 0 ? '#FFE082' : '#B0BEC5'
  const labBulb = hiIdx >= 1 ? '#FFCC80' : '#B0BEC5'
  const labSw = hiIdx >= 2 ? '#A5D6A7' : '#B0BEC5'
  const fsLab = 8.4
  txt(ctx, `电源（电池组 ${V_S.toFixed(1)} V）`, battX, yB + 22 * s + 6, { color: labBatt, fs: fitFs(ctx, `电源（电池组 ${V_S.toFixed(1)} V）`, fsLab, loopW * 0.42), weight: 800, align: 'center' })
  txt(ctx, `开关（${ui.lever >= 0.999 ? '闭合' : ui.lever <= 0.001 ? '断开' : '…'} · 点击可通断）`, swX, yB + 22 * s + 6, { color: labSw, fs: fitFs(ctx, `开关（${ui.lever >= 0.999 ? '闭合' : ui.lever <= 0.001 ? '断开' : '…'} · 点击可通断）`, fsLab, loopW * 0.46), weight: 800, align: 'center' })
  txt(ctx, `小灯泡（${V_S.toFixed(0)} V / ${P_RATED.toFixed(1)} W）`, bulbX, yT + 22 * s + 4, { color: labBulb, fs: fitFs(ctx, `小灯泡（${V_S.toFixed(0)} V / ${P_RATED.toFixed(1)} W）`, fsLab, loopW * 0.5), weight: 800, align: 'center' })

  /* ── 第 ① 步：依次高亮四部分 ── */
  if (hiIdx >= 0) {
    const rings = [
      [battX - 25 * s, yB - 21 * s, 50 * s, 38 * s, '#FFD54F'],
      [bulbX - 23 * s, yT - 23 * s, 46 * s, 46 * s, '#FFA726'],
      [swX - 25 * s, yB - 25 * s, 50 * s, 40 * s, '#81C784'],
      [xL - 12 * s, yT - 12 * s, loopW + 24 * s, loopH + 24 * s, '#64B5F6'],
    ]
    rings.forEach(([rx, ry, rw, rh, col], i) => {
      if (i > hiIdx) return
      const k2 = i === hiIdx ? 1 : 0.55
      ctx.save()
      ctx.setLineDash([4, 3])
      ctx.strokeStyle = hexA(col, k2)
      ctx.lineWidth = i === hiIdx ? 1.8 : 1.1
      ctx.shadowColor = hexA(col, 0.8 * k2)
      ctx.shadowBlur = i === hiIdx ? 8 : 3
      rr(ctx, rx, ry, rw, rh, 10)
      ctx.stroke()
      ctx.restore()
    })
  }

  /* ── 图例（电流 / 电子方向）── */
  const ly1 = yB + 46 * s + 4
  const lx = G.x0 + Math.max(6, (G.stageW - 226) / 2)
  const lgCol = on ? '#FF8A80' : '#78909C'
  const lgCol2 = on ? '#FFD54F' : '#78909C'
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, ly1, 2.6, 0, Math.PI * 2); ctx.fill()
  txt(ctx, '电流方向：电源外部 + 极 → − 极', lx + 14, ly1, { color: lgCol, fs: fitFs(ctx, '电流方向：电源外部 + 极 → − 极', 7.8, G.stageW - 30), weight: 800 })
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(lx + 5, ly1 + 15, 2.2, 0, Math.PI * 2); ctx.fill()
  txt(ctx, '自由电子：− 极 → + 极，与电流方向相反', lx + 14, ly1 + 15, { color: lgCol2, fs: fitFs(ctx, '自由电子：− 极 → + 极，与电流方向相反', 7.8, G.stageW - 30), weight: 800 })
  ctx.restore()

  /* ── 舞台横幅 ── */
  if (step === 0 && t >= TL0.SUM) {
    stageBanner(ctx, G, '四大组成：电源 + 用电器 + 开关 + 导线 → 接成闭合回路，才有电流', '#FFD54F')
  }
  if (step === 3 && short) {
    const pulse = t < TL3.CONC ? 0.55 + 0.45 * Math.abs(Math.sin(clock * 6)) : 1
    ctx.save()
    ctx.globalAlpha = pulse
    stageBanner(ctx, G, `短路警示：I = ${I_SHORT.toFixed(0)} A，会烧坏电源 —— 现实中严禁将电源两极直接短接！`, '#FF5252', true)
    ctx.restore()
  }
}

/* ================================================================== */
/* 右侧读数栏（画布内 300 px）                                          */
/* ================================================================== */
function headCard(ctx, G, step) {
  const x = G.panelX
  const y = G.top + 10
  const w = G.PW
  darkPanel(ctx, x, y, w, 44)
  txt(ctx, '简单电路 · 通路与断路', x + 11, y + 15, { color: '#ECEFF1', fs: 11.6, weight: 900 })
  txt(ctx, 'I = E/(R+r)  ·  U = E − Ir', x + 11, y + 31, { color: '#90A4AE', fs: 8.2, weight: 700, font: MONO })
  txt(ctx, String(step + 1).padStart(2, '0'), x + w - 12, y + 15, { color: 'rgba(255,255,255,0.18)', fs: 17, weight: 900, font: MONO, align: 'right' })
  return y + 44 + 6
}

function drawReadout(ctx, G, step, ui, y) {
  const x = G.panelX, w = G.PW, h = 116
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '实时读数', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  txt(ctx, `E = ${V_S.toFixed(1)} V · r = ${R_IN.toFixed(1)} Ω · R灯 = ${R_BULB.toFixed(1)} Ω`, x + w - 11, y + 14, { color: '#90A4AE', fs: 7.4, weight: 700, font: MONO, align: 'right' })
  const bw = (w - 22 - 12) / 3
  const by = y + 24
  const bh = 46
  const st = ui.status
  const intro0 = step === 0 && !ui.manual
  const cI = st === 'short' ? '#FF5252' : st === 'closed' ? '#64B5F6' : '#78909C'
  const cU = st === 'short' ? '#78909C' : st === 'closed' ? '#FFD54F' : '#78909C'
  const cP = st === 'closed' ? '#FFB74D' : '#78909C'
  const items = intro0
    ? [['电流 I', '—', cI], ['灯泡电压 U', '—', cU], ['灯泡功率 P', '—', cP]]
    : [
      ['电流 I', st === 'open' ? '0.00 A' : `${ui.I.toFixed(2)} A`, cI],
      ['灯泡电压 U', st === 'open' || st === 'short' ? '0.00 V' : `${ui.U.toFixed(2)} V`, cU],
      ['灯泡功率 P', st === 'closed' ? `${ui.P.toFixed(2)} W` : '0.00 W', cP],
    ]
  items.forEach(([lab, val, col], i) => {
    const bx = x + 11 + i * (bw + 6)
    rr(ctx, bx, by, bw, bh, 8)
    ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fill()
    ctx.strokeStyle = hexA(col, 0.45); ctx.lineWidth = 0.9; ctx.stroke()
    txt(ctx, lab, bx + bw / 2, by + 13, { color: '#90A4AE', fs: 7.2, weight: 800, align: 'center' })
    txt(ctx, val, bx + bw / 2, by + 31, { color: col, fs: fitFs(ctx, val, 13.0, bw - 10, MONO), weight: 900, font: MONO, align: 'center' })
  })
  // 状态条
  const sy = y + 78
  const sh = 26
  const stCol = st === 'closed' ? '#66BB6A' : st === 'short' ? '#FF5252' : '#90A4AE'
  const stTxt = intro0
    ? '— 待闭合开关 · 先认识电源、灯泡、开关、导线'
    : st === 'closed'
      ? `● 通路 · 有电流 · 灯泡发光（亮度 ${Math.round(ui.bright * 100)}%）`
      : st === 'short'
        ? `▲ 短路 · 电流 ${I_SHORT.toFixed(0)} A · 灯泡被短接熄灭`
        : '○ 断路 · 无电流 · 灯泡不亮'
  rr(ctx, x + 11, sy, w - 22, sh, 8)
  ctx.fillStyle = hexA(stCol, 0.16); ctx.fill()
  ctx.strokeStyle = hexA(stCol, 0.7); ctx.lineWidth = 1.1; ctx.stroke()
  txt(ctx, stTxt, x + w / 2, sy + sh / 2 + 0.5, { color: stCol, fs: fitFs(ctx, stTxt, 8.6, w - 38), weight: 900, align: 'center' })
  return y + h + 6
}

function drawFormula(ctx, G, step, ui, y) {
  let lines
  if (step === 0 && !ui.manual) {
    lines = [
      { t: '电源（电池组）→ 用电器（小灯泡）→ 开关 → 导线', col: '#90CAF9' },
      { t: '四部分连成闭合回路，电路才能工作', col: '#CFD8DC' },
      { t: '第①步先认元件，暂不读数', col: '#FFD54F' },
      { t: '第②步闭合开关看通路，第③步断开看断路', col: '#78909C' },
    ]
  } else if (ui.short) {
    lines = [
      { t: '短接线并接灯泡两端：R外 ≈ 0（电流走“捷径”）', col: '#FF8A80' },
      { t: 'U灯 = 0.00 V → 灯泡被短接，熄灭', col: '#CFD8DC' },
      { t: `I = E/r = ${V_S.toFixed(1)}/${R_IN.toFixed(1)} = ${I_SHORT.toFixed(0)} A（≈ 正常的 ${SHORT_X} 倍）`, col: '#FF5252', mono: true, big: true },
      { t: '会烧坏电源甚至引发火灾 —— 现实中严禁！', col: '#FF8A80' },
    ]
  } else if (!ui.on) {
    lines = [
      { t: '开关断开：回路不完整，断开处 R → ∞', col: '#90A4AE' },
      { t: 'I = 0.00 A → 灯丝中无电流 → 灯泡熄灭', col: '#B0BEC5' },
      { t: 'U灯 = 0.00 V（灯泡两端没有电压）', col: '#B0BEC5', mono: true },
      { t: `对比通路：I = ${I_CLOSED.toFixed(2)} A、U = ${U_BULB.toFixed(2)} V`, col: '#78909C' },
    ]
  } else {
    lines = [
      { t: `I = E/(R+r) = ${V_S.toFixed(1)}/${(R_BULB + R_IN).toFixed(1)} ≈ ${I_CLOSED.toFixed(2)} A`, col: '#64B5F6', mono: true, big: true },
      { t: `U灯 = IR = ${I_CLOSED.toFixed(2)}×${R_BULB.toFixed(1)} ≈ ${U_BULB.toFixed(2)} V`, col: '#FFD54F', mono: true, big: true },
      { t: `U = E − Ir = ${V_S.toFixed(2)} − ${U_IN.toFixed(2)} = ${U_BULB.toFixed(2)} V < E`, col: '#CFD8DC', mono: true },
      { t: `P灯 = UI ≈ ${P_BULB.toFixed(2)} W（额定 ${P_RATED.toFixed(1)} W → 亮度 ${Math.round(BRIGHT * 100)}%）`, col: '#FFB74D' },
    ]
  }
  const h = linesCard(ctx, G.panelX, y, G.PW, '公式与代入', lines, { lh: 13.6 })
  return y + h + 6
}

function drawStates(ctx, G, step, ui, y) {
  const x = G.panelX, w = G.PW, h = 64
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电路的三种状态', x + 11, y + 14, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const intro0 = step === 0 && !ui.manual
  const states = [
    ['通路', 'closed', '#66BB6A', '回路闭合 · 有电流'],
    ['断路', 'open', '#90A4AE', '某处断开 · I = 0'],
    ['短路', 'short', '#FF5252', '电阻极小 · 电流大'],
  ]
  const bw = (w - 22 - 10) / 3
  states.forEach(([name, key, col, sub], i) => {
    const bx = x + 11 + i * (bw + 5)
    const by = y + 23
    const bh = 34
    const active = !intro0 && ui.status === key
    rr(ctx, bx, by, bw, bh, 7)
    ctx.fillStyle = active ? hexA(col, 0.24) : 'rgba(255,255,255,0.04)'; ctx.fill()
    ctx.strokeStyle = active ? hexA(col, 0.95) : 'rgba(255,255,255,0.14)'; ctx.lineWidth = active ? 1.6 : 0.9; ctx.stroke()
    txt(ctx, name, bx + bw / 2, by + 11, { color: active ? col : '#78909C', fs: 9.2, weight: 900, align: 'center' })
    txt(ctx, sub, bx + bw / 2, by + 25, { color: active ? '#ECEFF1' : '#607D8B', fs: fitFs(ctx, sub, 6.8, bw - 6), weight: 700, align: 'center' })
  })
  return y + h + 6
}

function drawDirCard(ctx, G, ui, y) {
  const x = G.panelX, w = G.PW, h = 58
  darkPanel(ctx, x, y, w, h)
  txt(ctx, '电流方向 vs 自由电子', x + 11, y + 13, { color: '#ECEFF1', fs: 9.6, weight: 900 })
  const on = ui.on
  ctx.save()
  ctx.fillStyle = on ? '#FF5252' : '#546E7A'
  ctx.beginPath(); ctx.arc(x + 18, y + 30, 2.5, 0, Math.PI * 2); ctx.fill()
  txt(ctx, '电流 I：电源外部 + 极 → − 极（红点）', x + 28, y + 30, { color: on ? '#FF8A80' : '#607D8B', fs: fitFs(ctx, '电流 I：电源外部 + 极 → − 极（红点）', 8.0, w - 40), weight: 800 })
  ctx.fillStyle = on ? '#FFD54F' : '#546E7A'
  ctx.beginPath(); ctx.arc(x + 18, y + 45, 2.1, 0, Math.PI * 2); ctx.fill()
  txt(ctx, '自由电子：− 极 → + 极，与电流反向（黄点）', x + 28, y + 45, { color: on ? '#FFD54F' : '#607D8B', fs: fitFs(ctx, '自由电子：− 极 → + 极，与电流反向（黄点）', 8.0, w - 40), weight: 800 })
  ctx.restore()
  return y + h + 6
}

function drawPanel(ctx, G, step, t, ui) {
  let y = headCard(ctx, G, step)
  y = drawReadout(ctx, G, step, ui, y)
  y = drawFormula(ctx, G, step, ui, y)
  y = drawStates(ctx, G, step, ui, y)
  y = drawDirCard(ctx, G, ui, y)
  let rb
  if (step === 0) rb = t >= TL0.SUM ? { t: '四大组成齐全 → 形成回路（开关控制通断）', col: '#FFD54F', on: true } : { t: '继续看：简单电路由哪几部分组成？', col: '#FFD54F', on: false }
  else if (step === 1) rb = t >= TL1.CONC ? { t: '通路：I = 0.59 A，U灯 = 2.94 V，灯亮', col: '#66BB6A', on: true } : { t: '观察：闭合开关后，谁在流动？读数是多少？', col: '#FFD54F', on: false }
  else if (step === 2) rb = t >= TL2.CONC ? { t: '断路：I = 0.00 A，U灯 = 0.00 V，灯不亮', col: '#90A4AE', on: true } : { t: '观察：开关断开后，电流、电压怎样变化？', col: '#FFD54F', on: false }
  else rb = t >= TL3.CONC ? { t: '短路：I = E/r = 30 A，会烧坏电源！', col: '#FF5252', on: true } : (ui.short ? { t: '灯泡为什么反而熄灭？电流有多大？', col: '#FF8A80', on: false } : { t: '注意：导线并接灯泡两端会发生什么？', col: '#FFD54F', on: false })
  resultBox(ctx, G.panelX, y, G.PW, 30, rb.t, { col: rb.col, on: rb.on, fs: 9.0 })
}

/* ================================================================== */
/* 主绘制                                                              */
/* ================================================================== */
function drawScene(ctx, L, step, t, ui, clock) {
  const G = ecGeom(L)
  drawGvDarkSpace(ctx, L)
  drawTopBar(ctx, L, G, TOP_TITLE[step], CHIPS[step])
  // 底部旁白字幕：按演示进度切 STEP_CANVAS 的 4 句要点
  const ci = Math.min(STEP_CANVAS[step].length - 1, Math.floor((t / DUR[step]) * STEP_CANVAS[step].length))
  const cap = `▸ ${STEP_CANVAS[step][ci]}`
  const capMaxW = G.panelX - 10 - (L.left + 16)
  txt(ctx, cap, L.left + 16, L.top + L.H - 16, { color: '#B0C4D0', fs: fitFs(ctx, cap, 9.2, capMaxW), weight: 700 })
  drawStage(ctx, G, step, t, ui, clock)
  if (!L.narrow) drawPanel(ctx, G, step, t, ui)
}

/* ================================================================== */
/* 组件                                                                */
/* ================================================================== */
const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'

/**
 * 器件栏缩略图：直接用器材图纸的 render() 输出，尺寸交给 .bp-ic（40×24）缩放。
 * 与桌面/完整实验室同源 —— 保持原样（Tab2 冻结）。
 */
function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render(
    { id: `pal-${type}`, closed: true, showRead: false, f: 0.4 },
    { bright: 0.55, frac: 0.35, I: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function SimpleCircuitScene() {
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
        ding(1)
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.userSw === null ? 'a' : s.userSw ? 'c' : 'o'}|${ui.status}|${Math.floor(s.t * 10)}`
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
    ensureAudio()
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
    bump()
  }

  /** 画布点击：点在开关上 → 手动通断（▶ 演示 / 切步骤 恢复自动） */
  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    if (!hitSwitch(G, dx, dy)) return
    const cur = S.current
    const st = stateOf(cur.step, cur.t, cur.userSw)
    cur.userSw = !st.on
    if (!cur.run) { cur.run = true; cur.t = 0; cur.dinged = false }
    bump()
  }, [])

  const PRIMARY_IDLE = [
    '▶ 演示：依次认识电源、灯泡、开关、导线四部分',
    '▶ 演示：闭合开关，看电流方向与读数（I ≈ 0.59 A）',
    '▶ 演示：断开开关，看电流、电压归零（断路）',
    '▶ 演示：导线并接灯泡两端，看短路为什么危险',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : (paused ? '▶ 继续演示' : '⏸ 暂停')

  // 侧栏 live 卡（3 项，与画布读数同源；手机横屏用短标签）；第①步未操作前不预报 0.00 A / 断路
  const GOLD_D = '#B26A00'
  const intro0 = step === 0 && !ui.manual
  const iStr = intro0 ? '—' : ui.status === 'open' ? '0.00 A' : `${ui.I.toFixed(2)} A`
  const uStr = intro0 ? '—' : ui.status === 'closed' ? `${ui.U.toFixed(2)} V` : '0.00 V'
  const stStr = intro0 ? '— 待闭合' : ui.status === 'closed' ? '● 通路' : ui.status === 'short' ? '▲ 短路' : '○ 断路'
  const liveItems = [
    ['电流 I', iStr, intro0 ? '#78909C' : ui.status === 'short' ? '#C62828' : ui.status === 'closed' ? '#1565C0' : '#78909C', '电流 I'],
    ['灯泡电压 U', uStr, intro0 ? '#78909C' : ui.status === 'closed' ? GOLD_D : '#78909C', '电压 U'],
    ['电路状态', stStr, intro0 ? '#78909C' : ui.status === 'closed' ? '#2E7D32' : ui.status === 'short' ? '#C62828' : '#78909C', '状态'],
  ]

  const footNote = compact
    ? `口径：E=${V_S.toFixed(1)} V · r=${R_IN.toFixed(1)} Ω · R灯=${R_BULB.toFixed(1)} Ω`
    : `口径：电池组电动势 E = ${V_S.toFixed(1)} V、内阻 r = ${R_IN.toFixed(1)} Ω；小灯泡额定 ${V_S.toFixed(0)} V / ${P_RATED.toFixed(1)} W，按等效电阻 R = ${R_BULB.toFixed(1)} Ω 恒定处理（不计灯丝温度系数）；导线与短接线电阻忽略不计。闭合（通路）：I = E/(R+r) = ${V_S.toFixed(1)}/(${R_BULB.toFixed(1)}+${R_IN.toFixed(1)}) ≈ ${I_CLOSED.toFixed(2)} A，U灯 = IR ≈ ${U_BULB.toFixed(2)} V（内阻分压 Ir ≈ ${U_IN.toFixed(2)} V，所以端电压略小于电动势），P灯 = UI ≈ ${P_BULB.toFixed(2)} W（亮度 = P/P额 ≈ ${Math.round(BRIGHT * 100)}%）。断开（断路）：I = 0.00 A、U = 0.00 V。导线并接灯泡两端（短路）：U灯 = 0.00 V、灯泡熄灭，电源短路电流 I = E/r = ${I_SHORT.toFixed(0)} A ≈ 正常电流的 ${SHORT_X} 倍，会烧坏电源，现实中严禁；演示画面只作警示，不代表真实实验操作。画面点击开关可手动通断（「▶ 演示」或切换步骤恢复自动演示）。`
  const title = '简单电路'

  if (tab === 2) {
    /* Tab2：完全保留 BuilderSVG 自由搭建台（13 项电学共用，不重排） */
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
            /* 气泡落在画板内的左上角（画板在 scene-main 里 margin 12，所以 26 ≈ 板内 14px），
               不再骑在灰色边条上、也不越出板面 */
            offset={{ left: 26, top: 26 }}
            hint="点右侧器材加入 → 拖拽移动 → 点接线柱连线。轻点开关通断，双击电表看读数，双击器材删除（电脑可按 Delete）；轻点开关本体就是通断。"
            hintTitle="操作说明"
          />
          <BuilderPalette
            side="right"
            items={[
              // 图标直接用器材图纸 TYPES.render() 画出来，跟桌面/完整实验室同源，
              // 换图或改柱位后器件栏自动同步（不再是 🔋💡 这种与器材无关的表情符号）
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
            <canvas ref={canvasRef} style={styles.canvasAbs} onPointerDown={onCanvasDown} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div ref={sideScrollRef} style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '简单电路' : '⚡ 简单电路 · 通路与断路'}</div>
                <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 10, whiteSpace: 'nowrap' } : null) }}>{compact ? 'I = E/(R+r) · U = E − Ir' : RIGHT_TIP}</div>
              </div>
              {/* 手机横屏侧栏只有 ~240 px：徽标与标题并排会把标题裁掉 → compact 隐藏徽标 */}
              {!compact && <span style={styles.badge}>电学 · 概念与辨析</span>}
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
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35 }}>{v}</b>
                </div>
              ))}
            </div>
            {ui.manual && (
              <div style={styles.manualHint}>手动模式：已点击开关（点「▶ 演示」恢复自动演示）</div>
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
                {STEP_GUIDE[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}><RichText text={line} /></li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div><RichText text={CONCLUSION[step]} /></div></Section>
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
/* 样式（全幅场景画布 + 加宽侧栏，与 SimpleHarmonicMotionScene 同一套）    */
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