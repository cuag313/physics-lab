/**
 * EnergyConservationScene.jsx — 验证机械能守恒定律（力学第 19 项 · 高中力学 · 必修二）
 *
 * Tab1「📊 实验演示」对标抖音同知识点实验视频（四步）：
 *   ① 认识器材 · 先通电后释放：铁架台 + 打点计时器 + 学生电源 + 纸带 + 重锤；
 *      接通电源（指示灯亮）→ 释放纸带，重锤拖着纸带下落、点迹由密变疏。
 *   ② 纸带读点 · 中间时刻法求 v：放大读数条（横向纸带 + 毫米刻度尺），取 A=点 2、B=点 10，
 *      v_A = (s₃ − s₁)/(2T)、v_B = (s₁₁ − s₉)/(2T)，Δh = s_B − s_A。
 *   ③ 逐点算 · E–h 三线：表格逐行落账（h、v、Ek、Ep、E总），E–h 图三条线（Ek↑、Ep↓、E总 近水平）；
 *      ½v²–h 斜率 9.62 ≈ g（偏小 1.8%）。
 *   ④ 易错辨析：先放后通电 / 用 gt 或前段平均速度求 v / 重锤越轻越好或必须测质量。
 * Tab2「🔧 自己动手」= NbEnergyLab（NB 同款写实实验台，6 件错序装配 + 放大读数条点选 A、B）。
 * 物理口径全部来自 energyModel.js；画法来自 energyRig.js；右侧六栏用 RichText（**加粗** 只给条件/数值/易错词）。
 */
import React, { useRef, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import { useHideMobileFit } from '../ui/MobileZoom'
import RichText from '../ui/RichText'
import NbEnergyLab from './NbEnergyLab'
import {
  G, T_DOT, TAPE_DOTS, TOL_PCT, MASS_DEFAULT, MIN_TRIALS,
  accelOf, makeTape, velAt, velFromPrev, analyzePair, energySeries, slopeOf,
} from './energyModel'
import {
  energyLayout, eGeom, E_Y, drawEnergyApparatus, drawTapeStrip, stripGeom,
  drawEnergyGraph, drawEnergyCompare, drawECards, drawEStatus, drawETag,
  setEnergyTextScale,
} from './energyRig'
import { rr, txt as rawTxt, FONT, MONO } from './densityRig'

/* 宽屏手机横屏（笔记本画布 L.W 远大于 640）时放大画布内 UI 文字；
   设计坐标仍是 500 高，放大后靠布局重排避免相互挤压，桌面档位 UI=1 不受影响 */
let UI = 1
const UI_WIDE = 1.5
function etxt(ctx, text, x, y, o = {}) {
  return rawTxt(ctx, text, x, y, { ...o, fs: (o.fs ?? 10) * UI })
}

const C = {
  blue: '#1565C0', orange: '#E65100', green: '#2E7D32', purple: '#6A1B9A',
  red: '#C62828', teal: '#00897B', ink: '#263238', gray: '#78909C',
}

/* ---------------- 模型数据（模块级，rAF 内只读） ---------------- */
const A_DEMO = accelOf({ massG: MASS_DEFAULT })
const TAPE = makeTape({ massG: MASS_DEFAULT })
const S_MAX = TAPE.dots[TAPE.dots.length - 1].s
const SERIES = energySeries(TAPE)
const PAIR = analyzePair(TAPE, 2, 10) // A=点 2、B=点 10
const SLOPE = slopeOf([0, ...SERIES.map((p) => p.s)], [0, ...SERIES.map((p) => p.ek)])
const PAIR100 = analyzePair(makeTape({ massG: 100 }), 2, 10)
const V8_TRUE = velAt(TAPE, 8).v
const V8_WRONG = velFromPrev(TAPE, 8).v
const T_REAL = (TAPE_DOTS - 1) * T_DOT // 0.24 s
const E_DROP_PCT = ((SERIES[0].etot - SERIES[SERIES.length - 1].etot) / SERIES[0].etot) * 100
const PICK_PTS = [2, 4, 6, 8, 10, 11].map((i) => SERIES.find((p) => p.i === i))
const ALL_PARTS = { stand: true, ticker: true, supply: true, tape: true, weight: true, ruler: true }

/* ---------------- 步骤时长 ---------------- */
const DUR = [9.2, 10.6, 10.6, 9.6]
const T_PWR = 2.6
const T_REL = 3.6
const T_FALL = 1.7
const T1 = { A: 1.0, B: 3.2, H: 5.0, vA: 5.8, vB: 7.4, cmp: 9.0 }
const T2_ROWS = 7.4
const T3_ERR = [0.4, 3.4, 6.4]
const T3_CONC = 8.8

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

/* ---------------- 侧栏文案（RichText：**加粗** 只给条件/数值/易错词） ---------------- */
const LESSON = {
  purpose: '验证只有重力做功时，重锤减少的重力势能等于增加的动能，即**机械能守恒**。',
  principle: '重锤从静止**自由下落**，下落 h 时：\n减少的重力势能 **ΔEp = mgh**，增加的动能 **ΔEk = ½mv²**。\n若机械能守恒：**mgh = ½mv²**，约去 m 只需验证 **gh = ½v²**（不必测质量）。\n瞬时速度用**中间时刻法**：\n**v_n = (s_{n+1} − s_{n−1}) / (2T)**，T = 0.02 s（s 为从点 0 量起的位移）。',
  apparatus: '①**铁架台**（带铁夹）\n②**电磁打点计时器**（50 Hz）\n③**学生电源**（4–6 V 交流）\n④**纸带**、**重锤**（100 / 200 / 300 g）\n⑤**毫米刻度尺**（读数到 0.1 mm）',
}

const STEPS = [
  { short: '① 器材·释放' },
  { short: '② 纸带求 v' },
  { short: '③ E–h 三线' },
  { short: '④ 易错辨析' },
]
const TOP_TITLE = [
  '① 认识器材：为什么必须「先通电、后释放」？',
  '② 纸带读点：纸带上没有速度计，v 怎么求？',
  '③ 逐点算：重力势能减少多少，动能就增加多少？',
  '④ 易错辨析：三个常错说法，你中招了吗？',
]
const RIGHT_TIP = ['自由落体法 · 先通电后释放 · 13 个点', `${TAPE_DOTS} 个点 · T = 0.02 s · 重锤 ${MASS_DEFAULT} g`, '中间时刻法 v = Δs / (2T) · E–h 三线', `误差 ≤ ${TOL_PCT}% · 至少 ${MIN_TRIALS} 组合格`]
const CHIPS = [
  ['50 Hz · T = 0.02 s', `重锤 ${MASS_DEFAULT} g`, '铁架台+计时器'],
  ['A = 点 2', 'B = 点 10', 'Δh = 18.47 cm'],
  ['Ek 升 · Ep 降', 'E总 近水平', '斜率 9.63 ≈ g'],
  ['① 先通电后释放', '② 中间时刻法', '③ m 约去不必测'],
]

const STEP_GUIDE = [
  [
    '装器材：**铁架台**立杆固定**打点计时器**，**学生电源**红黑导线接计时器；**纸带**穿过限位孔，下端用夹子挂**重锤**，手竖直提住纸带上端。',
    '**先接通电源**（50 Hz，每 0.02 s 打一点），待打点稳定后再**松开纸带**。',
    '重锤拖着纸带**自由下落**：点 0 是释放点（v₀ = 0），点迹**由密变疏**。',
    '选点迹清晰、第 1、2 点间距**接近 2 mm** 的纸带（本台 300 g 纸带为 1.9 mm ✓）。',
  ],
  [
    '把纸带放大，用**毫米刻度尺**从点 0 量起：s_A = **0.77 cm**（点 2），s_B = **19.24 cm**（点 10），Δh = **18.47 cm**。',
    '求 A 点速度：v_A = (s₃ − s₁)/(2T) = (0.0173 − 0.0019) m ÷ 0.04 s = **0.385 m/s**。',
    '求 B 点速度：v_B = (s₁₁ − s₉)/(2T) = (0.2328 − 0.1558) m ÷ 0.04 s = **1.925 m/s**。',
    '首末点（点 0、点 12）没有前后两点，**不能用**中间时刻法。',
  ],
  [
    '逐点算：v_n = (s_{n+1} − s_{n−1})/(2T)，**Ek = ½v²**，以纸带最低点为零势能面 **Ep = g(h_max − h)**（每 1 kg）。',
    '随 h 增大：**Ek 单调增**、**Ep 单调减**，两者之和 **E总** 近似不变（2.715 → 2.676 J/kg，只降 **1.5%**）。',
    '作 **½v²–h 图像**：过原点直线，斜率 k = **9.63 m/s²** ≈ g = 9.8 m/s²（偏小 **1.8%**，阻力做负功）。',
    '结论：误差允许范围内 **mgh = ½mv²**，机械能守恒。',
  ],
  [
    '易错①：**先释放纸带、后接通电源** → 开头没有点，点 0 不是释放点（v₀ ≠ 0），不能用 gh = ½v²。',
    '易错②：用 **v = gt** 或 **v = √(2gh)** 是把待验证的结论当已知；用 (s_n − s_{n−1})/T 偏小（本台第 8 点 1.440 vs 1.538 m/s）。',
    '易错③：**m 约去不必测质量**；重锤应选**质量大、体积小**的，阻力占比小（100 g 误差 5.5% 超限，300 g 仅 1.7%）。',
    '阻力使 **ΔEk 略小于 ΔEp**（纸带与限位孔摩擦、空气阻力做负功），所以结论要写「在误差允许范围内」。',
  ],
]

const STEP_NOTES = [
  [
    '⚠ 必须**先接通电源、后释放纸带**，顺序反了开头没有点或点 0 不是释放点。',
    '计时器接 **4–6 V 交流**电源（50 Hz），不能用直流；纸带竖直、不歪斜以减小摩擦。',
    '本台显示为课堂示意：画面慢放，**非真实时间**（真实下落 0.24 s）。',
  ],
  [
    '**首末点不能选**：中间时刻法需要该点前后各一个点；选内部点且两点间距 **≥ 5 cm**。',
    '刻度尺读数估读到 **0.1 mm**，时间 T = 0.02 s 不要代错成 0.1 s。',
    '不能用 v = gt、v = √(2gh) 求速度（等于拿结论证结论）。',
  ],
  [
    'Ek、Ep 都按**每 1 kg** 计（单位 J/kg），质量 m 在 gh = ½v² 中约去，不必测质量。',
    '零势能面要选定并前后一致（本台取纸带最低点）；E总 有微小下降是阻力，不是“算错”。',
    '斜率 k 比 g 略小是系统误差（阻力），不是「机械能不守恒」。',
  ],
  [
    '阻力不可避免，只能**减小**（重锤质量大、体积小；纸带竖直；限位孔光滑），不能消除。',
    '重锤质量越大，阻力占比越小、误差越小；但 m 本身不出现在验证式里。',
    '结论表述要带前提：**在误差允许范围内**、**只有重力做功**（阻力很小）。',
  ],
]

const CONCLUSION = [
  `器材装齐、先通电后释放：重锤 ${MASS_DEFAULT} g 拖着纸带自由下落，${TAPE_DOTS} 个点由密变疏，点 0 是释放点（v₀ = 0），最后一点位移 **${(S_MAX * 100).toFixed(2)} cm**。`,
  `A = 点 2、B = 点 10：Δh = **18.47 cm**，v_A = **0.385 m/s**，v_B = **1.925 m/s**；ΔEp/m = **1.810 J/kg**，ΔEk/m = **1.779 J/kg**，ΔEk 比 ΔEp 小 **${PAIR.errPct.toFixed(2)}%**（≤ ${TOL_PCT}% 合格）。`,
  `E–h 三线：Ek 升、Ep 降，**E总 只降 ${E_DROP_PCT.toFixed(1)}%**；½v²–h 斜率 **${SLOPE.toFixed(2)} m/s²** ≈ g（偏小 ${(((G - SLOPE) / G) * 100).toFixed(1)}%）→ 误差允许范围内 **mgh = ½mv²**。`,
  `**只有重力做功**（阻力很小）时，减少的重力势能等于增加的动能：**机械能守恒**。阻力使 ΔEk 略小于 ΔEp；质量 m 约去，**不必测量质量**；重锤应选质量大、体积小的（100 g 误差 ${PAIR100.errPct.toFixed(2)}% 超限，300 g 仅 ${PAIR.errPct.toFixed(2)}%）。`,
]

const HANDS_ON = {
  goal: `自己动手：6 件器材错序装配 → 选重锤 100 / 200 / 300 g → 先「🔌 接通电源」再「✋ 释放纸带」→ 取下纸带，在放大读数条上点选 A、B 两个内部计数点（间距 ≥ 5 cm）→ 中间时刻法求 v_A、v_B → 比较 ΔEp 与 ΔEk 并记录 → 至少 ${MIN_TRIALS} 组合格记录（|误差| ≤ ${TOL_PCT}%）后得出结论。`,
  apparatus: ['铁架台（带铁夹）', '电磁打点计时器（50 Hz）', '学生电源', '纸带', '重锤（100 / 200 / 300 g）', '毫米刻度尺'],
  steps: [
    '按 ①铁架台 → ②打点计时器 → ③学生电源 → ④纸带 → ⑤重锤 → ⑥毫米刻度尺 的顺序装配 6 件器材（乱序点错会提示）。',
    '选重锤质量 → 点「🔌 接通电源」→ 再点「✋ 释放纸带」（先释放后通电会被拦错）。',
    '重锤下落、纸带打点（画面慢放，非真实时间）→ 点「✂ 取下纸带」。',
    '在放大读数条上依次点选 A、B 两点（首末点、同点、间距 < 5 cm 都会被拦错），点「📌 计算并记录」。',
    '可换一对点或「↻ 重打一条纸带」换重锤再测，合格满 3 组后点「✓ 得出结论」。',
  ],
  note: `口径：g = 9.8 m/s²，50 Hz（T = 0.02 s），纸带 ${TAPE_DOTS} 个点；阻力合力 F_f = 0.054 N → a = g − F_f/m（100 / 200 / 300 g → 9.260 / 9.530 / 9.620 m/s²）；v_n = (s_{n+1} − s_{n−1})/(2T)；ΔEp/m = g·Δh、ΔEk/m = ½(v_B² − v_A²)；读数 0.1 mm、放大读数条 1 mm ≈ 1 px；|误差| ≤ 5% 合格，至少 3 组；同一重锤 + 同一区间不重复计数；画面慢放约 4.8×，非真实时间。`,
}

/* ---------------- 画布辅助 ---------------- */
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v }
function fillBg(ctx, L) { ctx.fillStyle = '#2B3136'; ctx.fillRect(L.left, L.top, L.W, L.H) }

/** Tab1 右侧面板：比 Tab2 更宽（房间暗场下用亮色卡片浮层）；宽屏手机横屏再加宽一档给放大文字留位 */
function tabPanel(L) {
  if (L.panelW != null) return { x: L.panelX, w: L.panelW }
  const pw = Math.max(330, Math.min(420, L.W - 300))
  return { x: L.right - pw - 14, w: pw }
}

function drawTopBar(ctx, L, title, chips, tip) {
  const big = UI > 1
  // 标题与胶囊在宽屏下换用略小一档的放大倍率，避免横向伸到右侧器材上
  const ts = big ? 14.6 * 1.38 : 14.6
  const cs = big ? 9.4 * 1.38 : 9.4
  const ph = big ? 24 : 20
  const titleY = L.top + (big ? 20 : 22)
  const cy = L.top + (big ? 48 : 44)
  ctx.save()
  ctx.shadowColor = 'rgba(0,0,0,0.55)'
  ctx.shadowBlur = 6
  rawTxt(ctx, title, L.left + 16, titleY, { color: '#FFFFFF', fs: ts, weight: 900 })
  ctx.restore()
  // chips
  let cx = L.left + 16
  ctx.save()
  ctx.font = `800 ${cs}px ${FONT}`
  chips.forEach((s) => {
    const tw = ctx.measureText(s).width + (big ? 22 : 18)
    const limit = big && L.panelX != null ? L.panelX - 10 : L.right - 10
    if (cx + tw > limit) return
    rr(ctx, cx, cy - ph / 2, tw, ph, ph / 2)
    ctx.fillStyle = big ? 'rgba(46,52,58,0.94)' : 'rgba(255,255,255,0.14)'; ctx.fill()
    ctx.strokeStyle = big ? 'rgba(255,255,255,0.36)' : 'rgba(255,255,255,0.30)'; ctx.lineWidth = 1; ctx.stroke()
    rawTxt(ctx, s, cx + tw / 2, cy + 0.5, { color: '#ECEFF1', fs: cs, weight: 800, align: 'center' })
    cx += tw + 6
  })
  ctx.restore()
  // 右上提示：桌面保留；宽屏手机右上已很挤，省略以免再压器材/文字
  if (!big) {
    ctx.save()
    ctx.font = `700 9.4px ${FONT}`
    const tw2 = ctx.measureText(tip).width
    ctx.restore()
    if (cx + 16 + tw2 <= L.right - 14) {
      rawTxt(ctx, tip, L.right - 14, L.top + 22, { color: '#B0BEC5', fs: 9.4, weight: 700, align: 'right' })
    }
  }
}

function wrap(ctx, text, maxW, fs, weight = 700) {
  ctx.save()
  ctx.font = `${weight} ${fs * UI}px ${FONT}`
  const out = []
  let line = ''
  for (const ch of text) {
    const test = line + ch
    if (ctx.measureText(test).width > maxW && line) {
      // 句末标点不单独掉到下一行
      if ('。，、；：！？）'.includes(ch)) { out.push(test); line = '' } else { out.push(line); line = ch }
    } else line = test
  }
  if (line) out.push(line)
  ctx.restore()
  return out
}

function panelCard(ctx, x, y, w, title, color = C.ink) {
  rr(ctx, x, y, w, 42, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = color
  rr(ctx, x + 12, y + 13, 4, 16, 2); ctx.fill()
  etxt(ctx, title, x + 22, y + 21.5, { color, fs: 11.4, weight: 900 })
  return y + 42
}

/* ================================================================== */
/* 第①步：认识器材 · 先通电后释放                                       */
/* ================================================================== */
function drawStep0(ctx, L, t, clock) {
  const powered = t >= T_PWR && t < T_REL + T_FALL + 0.35
  const hand = t < T_REL
  let disp = 0
  if (t >= T_REL) {
    const p = clamp01((t - T_REL) / T_FALL)
    const simT = p * T_REAL
    disp = p >= 1 ? S_MAX : 0.5 * A_DEMO * simT * simT
  }
  const dots = t >= T_REL ? TAPE.dots.filter((d) => d.s <= disp + 1e-6).map((d) => ({ i: d.i, s: d.s })) : []
  drawEnergyApparatus(ctx, L, { parts: ALL_PARTS, powered, disp, dots, massG: MASS_DEFAULT, clock, hand, showHandLabel: !L.tab1Wide })
  const P = tabPanel(L)
  const wide = UI > 1
  let y = L.top + 62
  // 操作顺序清单
  const steps = [
    { at: -1, txt: '铁架台固定计时器，纸带穿过限位孔，下端挂重锤' },
    { at: 0.9, txt: '手竖直提住纸带上端，重锤静止在计时器下方' },
    { at: T_PWR, txt: '先接通 50 Hz 电源，待打点稳定（指示灯亮）' },
    { at: T_REL, txt: '松开纸带：重锤拖着纸带自由下落，点迹由密变疏' },
    { at: T_REL + T_FALL, txt: '纸带打完：点 0 是释放点，共 13 个点' },
  ]
  const rowH = wide ? 21.5 : 19
  const rowOff = wide ? 9 : 8
  const headH = 44 + steps.length * rowH + 8
  rr(ctx, P.x, y, P.w, headH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  ctx.fillStyle = C.orange; rr(ctx, P.x + 12, y + 13, 4, 16, 2); ctx.fill()
  etxt(ctx, '🧭 操作顺序：先通电、后释放', P.x + 22, y + 21.5, { color: C.orange, fs: 11.4, weight: 900 })
  steps.forEach((st, i) => {
    const on = t >= st.at
    const yy = y + 44 + i * rowH + rowOff
    ctx.beginPath(); ctx.arc(P.x + 22, yy, wide ? 7.6 : 6.5, 0, Math.PI * 2)
    ctx.fillStyle = on ? C.green : 'rgba(176,190,197,0.35)'; ctx.fill()
    etxt(ctx, on ? '✓' : String(i + 1), P.x + 22, yy + 0.5, { color: on ? '#FFFFFF' : '#607D8B', fs: 7.8, weight: 900, align: 'center' })
    etxt(ctx, st.txt, P.x + 36, yy + 0.5, { color: on ? '#263238' : '#90A4AE', fs: 9.4, weight: on ? 800 : 600 })
  })
  y += headH + 8
  // 本台口径
  y = panelCard(ctx, P.x, y, P.w, `🔎 本台口径（重锤 ${MASS_DEFAULT} g）`, C.blue) + 4
  const info = [
    `重力加速度 g = ${G} m/s²；计时器 50 Hz → T = ${T_DOT} s`,
    `阻力合力 F_f = 0.054 N → a = g − F_f/m = ${A_DEMO.toFixed(3)} m/s²`,
    `13 个点覆盖下落 ${(S_MAX * 100).toFixed(2)} cm，点 0 与点 1 间距 ${(TAPE.dots[1].s * 1000).toFixed(1)} mm ≈ 2 mm`,
    `画面为课堂慢放，非真实时间（真实下落 ${T_REAL.toFixed(2)} s）`,
  ]
  const infoPitch = wide ? 18 : 15
  const infoH = wide ? info.length * infoPitch + 16 : info.length * 15 + 14
  rr(ctx, P.x, y, P.w, infoH, 11)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  info.forEach((ln, i) => etxt(ctx, ln, P.x + 12, y + (wide ? 17 : 15) + i * infoPitch, { color: '#37474F', fs: 9.2, weight: 700 }))
  y += infoH + 8
  // 选纸带判据
  if (t >= T_REL + T_FALL) {
    const doneH = wide ? 64 : 52
    rr(ctx, P.x, y, P.w, doneH, 11)
    ctx.fillStyle = 'rgba(232,245,233,0.96)'; ctx.fill()
    ctx.strokeStyle = '#A5D6A7'; ctx.lineWidth = 1.1; ctx.stroke()
    etxt(ctx, '✓ 这条纸带可用', P.x + 12, y + (wide ? 15 : 14), { color: C.green, fs: 9.8, weight: 900 })
    etxt(ctx, '点迹清晰、在同一直线上；点 0 与点 1 间距 1.9 mm ≈ 2 mm', P.x + 12, y + (wide ? 33 : 30), { color: '#2E7D32', fs: 9, weight: 700 })
    etxt(ctx, '→ 说明点 0 就是释放点（v₀ = 0）', P.x + 12, y + (wide ? 50 : 43), { color: '#2E7D32', fs: 9, weight: 800 })
  }
  // 状态条
  let msg
  let tone = 'info'
  if (t < T_PWR) { msg = '器材装好：计时器固定在铁架台上，纸带穿过限位孔，手竖直提住纸带上端'; tone = 'info' }
  else if (t < T_REL) { msg = '电源已接通：计时器 50 Hz 振动打点（每 0.02 s 一点）… 手先别松开纸带'; tone = 'ok' }
  else if (t < T_REL + T_FALL) { msg = '释放纸带：重锤拖着纸带自由下落，点迹由密变疏（画面慢放，非真实时间）'; tone = 'warn' }
  else { msg = '纸带打好了：13 个点，点 0 是释放点（v₀ = 0）· 下一步：放大纸带、中间时刻法求速度'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第②步：纸带读点 · 中间时刻法求 v                                     */
/* ================================================================== */
function drawStep1(ctx, L, t, clock) {
  const A = t >= T1.A ? 2 : null
  const B = t >= T1.B ? 10 : null
  const dots = TAPE.dots.map((d) => ({ i: d.i, s: d.s, big: d.i === 2 || d.i === 10 }))
  drawEnergyApparatus(ctx, L, { parts: ALL_PARTS, powered: false, disp: S_MAX, dots, massG: MASS_DEFAULT, clock, hand: false })
  drawETag(ctx, eGeom(L).xs - 42, E_Y.TAPE_TOP0 + 22, A == null ? '纸带：从点 0 向下数' : B == null ? '已选 A = 点 2，再选 B' : 'A = 点 2 · B = 点 10', { bg: 'rgba(255,248,231,0.95)', fs: 9, maxRight: tabPanel(L).x - 12 })
  const P = tabPanel(L)
  const wide = UI > 1
  const sw = wide ? P.w - 24 : Math.min(P.w, 400)
  const sx = P.x + (P.w - sw) / 2
  const sy = L.top + 60
  const geom = stripGeom({ x: sx, y: sy, w: sw, tape: TAPE })
  const hint = A == null ? '放大纸带 + 毫米刻度尺：先读点 A（点 2）'
    : B == null ? 's_A = 0.77 cm ✓ 再读点 B（点 10）'
      : t < T1.H ? 'Δh = s_B − s_A = 18.47 cm'
        : t < T1.vA ? '求 A 点速度：v_A = (s₃ − s₁)/(2T)'
          : t < T1.vB ? `v_A = ${PAIR.vA.toFixed(3)} m/s ✓ 再求 B 点速度`
            : `v_B = ${PAIR.vB.toFixed(3)} m/s ✓ 比较 ΔEp 与 ΔEk`
  drawTapeStrip(ctx, geom, {
    tape: TAPE, A, B, showMarks: true, title: `放大读数条（重锤 ${MASS_DEFAULT} g · ${TAPE_DOTS} 个点）`,
    hint, hintTone: (A != null && B != null) ? C.green : '#607D8B',
  })
  let y = sy + geom.cardH + 8
  y = drawECards(ctx, sx, y, sw, [
    { label: 's_A（点 2）', value: A == null ? '—' : `${TAPE.dots[2].s.toFixed(4)} m`, color: C.blue, sub: A == null ? '' : `${(TAPE.dots[2].s * 100).toFixed(2)} cm` },
    { label: 's_B（点 10）', value: B == null ? '—' : `${TAPE.dots[10].s.toFixed(4)} m`, color: C.orange, sub: B == null ? '' : `${(TAPE.dots[10].s * 100).toFixed(2)} cm` },
    { label: 'v_A（中间时刻）', value: t < T1.vA ? '—' : `${PAIR.vA.toFixed(3)} m/s`, color: C.teal, sub: '(s₃ − s₁) / 2T' },
    { label: 'v_B（中间时刻）', value: t < T1.vB ? '—' : `${PAIR.vB.toFixed(3)} m/s`, color: C.purple, sub: '(s₁₁ − s₉) / 2T' },
  ])
  y += 8
  const pair = t >= T1.cmp ? { dEp: PAIR.dEp, dEk: PAIR.dEk, errPct: PAIR.errPct } : null
  drawEnergyCompare(ctx, sx, y, sw, { pair, pass: Math.abs(PAIR.errPct) <= TOL_PCT })
  y += 72
  // 公式卡
  const lines = []
  if (t >= T1.vA) lines.push(`v_A = (s₃ − s₁)/(2T) = (${TAPE.dots[3].s.toFixed(4)} − ${TAPE.dots[1].s.toFixed(4)}) ÷ ${(2 * T_DOT).toFixed(2)} = ${PAIR.vA.toFixed(3)} m/s`)
  if (t >= T1.vB) lines.push(`v_B = (s₁₁ − s₉)/(2T) = (${TAPE.dots[11].s.toFixed(4)} − ${TAPE.dots[9].s.toFixed(4)}) ÷ ${(2 * T_DOT).toFixed(2)} = ${PAIR.vB.toFixed(3)} m/s`)
  if (t >= T1.cmp) lines.push(`Δh = s_B − s_A = ${PAIR.dh.toFixed(4)} m → ΔEp/m = g·Δh = ${PAIR.dEp.toFixed(3)} J/kg；ΔEk/m = ½(v_B² − v_A²) = ${PAIR.dEk.toFixed(3)} J/kg`)
  if (!lines.length) lines.push('中间时刻的瞬时速度 = 这段时间内的平均速度：v_n = (s_{n+1} − s_{n−1}) / (2T)')
  const fh = wide ? 18 + lines.length * 19 : 16 + lines.length * 14
  rr(ctx, sx, y, sw, fh, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = t >= T1.cmp ? '#A5D6A7' : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  lines.forEach((ln, i) => {
    const baseFs = 9.4 * UI
    ctx.save()
    ctx.font = `800 ${baseFs}px ${MONO}`
    const fsFit = Math.min(baseFs, (baseFs * (sw - 24)) / Math.max(1, ctx.measureText(ln).width))
    ctx.restore()
    rawTxt(ctx, ln, sx + 12, y + (wide ? 18 : 16) + i * (wide ? 19 : 14), { color: i === lines.length - 1 && t >= T1.cmp ? C.green : '#37474F', fs: fsFit, weight: 800, font: MONO })
  })
  let msg
  let tone = 'info'
  if (t < T1.A) { msg = '把纸带放大，配毫米刻度尺：从点 0 起逐点读数，先找点 A（点 2）'; tone = 'info' }
  else if (t < T1.B) { msg = `点 A = 点 2：s_A = ${(TAPE.dots[2].s * 100).toFixed(2)} cm（不能用点 0：它是释放点，没有前一个点）`; tone = 'info' }
  else if (t < T1.H) { msg = `点 B = 点 10：s_B = ${(TAPE.dots[10].s * 100).toFixed(2)} cm → Δh = s_B − s_A = ${PAIR.dhCm.toFixed(2)} cm（≥ 5 cm，够大）`; tone = 'info' }
  else if (t < T1.vB) { msg = '中间时刻法：v_A = (s₃ − s₁)/(2T)——用 A 点前后相邻两点的位移，T = 0.02 s'; tone = 'warn' }
  else if (t < T1.cmp) { msg = `v_B = (s₁₁ − s₉)/(2T) = ${PAIR.vB.toFixed(3)} m/s；不能用 v = gt 或 v = √(2gh) 代替读数`; tone = 'warn' }
  else { msg = `ΔEp/m = ${PAIR.dEp.toFixed(3)} J/kg，ΔEk/m = ${PAIR.dEk.toFixed(3)} J/kg：ΔEk 比 ΔEp 小 ${PAIR.errPct.toFixed(2)}%（阻力做负功）✓`; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第③步：逐点算 · E–h 三线                                            */
/* ================================================================== */
function drawStep2(ctx, L, t, clock) {
  drawEnergyApparatus(ctx, L, {
    parts: ALL_PARTS, powered: false, disp: S_MAX,
    dots: TAPE.dots.map((d) => ({ i: d.i, s: d.s, big: d.i === 2 || d.i === 10 })),
    massG: MASS_DEFAULT, clock, hand: false,
  })
  drawETag(ctx, eGeom(L).xs - 42, E_Y.TAPE_TOP0 + 22, '同一条纸带：Ek、Ep、E总', { fs: 9, maxRight: tabPanel(L).x - 12 })
  const P = tabPanel(L)
  const wide = UI > 1
  let y = L.top + 60
  const prog = clamp01(t / T2_ROWS)
  const gh = wide ? 180 : 186
  drawEnergyGraph(ctx, P.x, y, P.w, gh, { series: SERIES, prog, title: 'E–h 图像（每 1 kg；以纸带最低点为零势能面）' })
  y += gh + 6
  // 表格
  const rows = PICK_PTS
  const rowPitch = wide ? 17 : 13.5
  const rh = (wide ? 32 : 24) + rows.length * rowPitch + 6
  rr(ctx, P.x, y, P.w, rh, 10)
  ctx.fillStyle = 'rgba(255,255,255,0.97)'; ctx.fill()
  ctx.strokeStyle = '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  const cols380 = [24, 68, 130, 196, 260, 326]
  const kx = P.w / 380
  const colW = cols380.map((cx) => P.x + cx * kx)
  const heads = ['点', 'h(cm)', 'v(m/s)', 'Ek(J/kg)', 'Ep(J/kg)', 'E总(J/kg)']
  heads.forEach((hTxt, i) => etxt(ctx, hTxt, colW[i], y + (wide ? 15 : 13), { color: '#607D8B', fs: 8.2, weight: 900, align: i === 0 ? 'left' : 'right' }))
  ctx.strokeStyle = '#E3EAF2'; ctx.lineWidth = 0.8
  ctx.beginPath(); ctx.moveTo(P.x + 8, y + (wide ? 27 : 21)); ctx.lineTo(P.x + P.w - 8, y + (wide ? 27 : 21)); ctx.stroke()
  const shown = Math.min(rows.length, Math.floor(prog * rows.length + 1e-6))
  rows.forEach((r, k) => {
    const yy = y + (wide ? 38 : 34) + k * rowPitch
    if (k >= shown) return
    const vals = [String(r.i), r.sCm.toFixed(2), r.v.toFixed(3), r.ek.toFixed(3), r.ep.toFixed(3), r.etot.toFixed(3)]
    vals.forEach((v, i) => etxt(ctx, v, colW[i], yy + (wide ? 4 : 4), { color: i === 5 ? C.green : i === 3 ? C.orange : i === 4 ? C.blue : '#37474F', fs: 8.6, weight: i === 0 ? 900 : 800, align: i === 0 ? 'left' : 'right', font: MONO }))
  })
  y += rh + 6
  // 总结卡
  const doneP = t >= T2_ROWS
  const sumH = wide ? 70 : 74
  rr(ctx, P.x, y, P.w, sumH, 10)
  ctx.fillStyle = doneP ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.96)'; ctx.fill()
  ctx.strokeStyle = doneP ? '#A5D6A7' : '#DDE5ED'; ctx.lineWidth = 1.1; ctx.stroke()
  if (!doneP) {
    etxt(ctx, `逐点计算结果：已录入 ${shown}/${rows.length} 个点（描点中…）`, P.x + 12, y + (wide ? 17 : 18), { color: '#546E7A', fs: 9.4, weight: 800 })
    etxt(ctx, '随 h 增大：Ek 单调增、Ep 单调减；看两者之和 E总 怎么变？', P.x + 12, y + (wide ? 39 : 38), { color: '#78909C', fs: 9, weight: 700 })
  } else {
    etxt(ctx, `✓ ½v²–h 图像斜率 k = ${SLOPE.toFixed(2)} m/s² ≈ g = ${G} m/s²（偏小 ${(((G - SLOPE) / G) * 100).toFixed(1)}%，阻力）`, P.x + 12, y + (wide ? 15 : 17), { color: C.green, fs: 9.4, weight: 900 })
    etxt(ctx, `✓ E总 从 ${SERIES[0].etot.toFixed(3)} 只降到 ${SERIES[SERIES.length - 1].etot.toFixed(3)} J/kg（降 ${E_DROP_PCT.toFixed(1)}%）→ 近似守恒`, P.x + 12, y + (wide ? 35 : 35), { color: C.green, fs: 9.4, weight: 800 })
    etxt(ctx, '✓ 误差允许范围内 mgh = ½mv²，即机械能守恒', P.x + 12, y + (wide ? 55 : 55), { color: '#1B5E20', fs: 10, weight: 900 })
  }
  let msg
  let tone = 'info'
  if (!doneP) { msg = `逐点算（每 1 kg）：v_n 用中间时刻法，Ek = ½v²，Ep = g(h_max − h)，E总 = Ek + Ep —— 已录入 ${shown}/6 个点`; tone = 'info' }
  else { msg = `E总 几乎是一条水平线（只降 ${E_DROP_PCT.toFixed(1)}%）；½v²–h 斜率 ${SLOPE.toFixed(2)} ≈ g → 减少的重力势能转化成了动能 ✓`; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ================================================================== */
/* 第④步：易错辨析                                                      */
/* ================================================================== */
function drawStep3(ctx, L, t, clock) {
  drawEnergyApparatus(ctx, L, {
    parts: ALL_PARTS, powered: false, disp: S_MAX,
    dots: TAPE.dots.map((d) => ({ i: d.i, s: d.s, big: d.i === 2 || d.i === 10 })),
    massG: MASS_DEFAULT, clock, hand: false,
  })
  drawETag(ctx, eGeom(L).xs - 42, E_Y.TAPE_TOP0 + 22, `对照：${MASS_DEFAULT} g · 点 2–10`, { fs: 9, maxRight: tabPanel(L).x - 12 })
  const P = tabPanel(L)
  const wide = UI > 1
  let y = L.top + 60
  const errs = [
    {
      title: '✗ 易错① 先释放纸带，后接通电源',
      bad: '开头没有点，点 0 不是释放点（v₀ ≠ 0），mgh = ½mv² 不能直接用。',
      good: '先接通电源，待打点稳定后再释放纸带。',
    },
    {
      title: '✗ 易错② 用 v = gt、v = √(2gh) 求速度',
      bad: `等于把待验证的结论当已知；用 (s_n − s_{n−1})/T 偏小：第 8 点 ${V8_WRONG.toFixed(3)} vs ${V8_TRUE.toFixed(3)} m/s。`,
      good: '用中间时刻法 v_n = (s_{n+1} − s_{n−1}) / (2T)。',
    },
    {
      title: '✗ 易错③ 重锤越轻越好 / 必须测质量',
      bad: `m 约去不必测；100 g 阻力占比大，误差 ${PAIR100.errPct.toFixed(2)}% > ${TOL_PCT}%。`,
      good: `选质量大、体积小的重锤：300 g 误差仅 ${PAIR.errPct.toFixed(2)}% ✓`,
    },
  ]
  errs.forEach((e, i) => {
    const on = t >= T3_ERR[i]
    const ch = wide ? 112 : 106
    const gap = wide ? 6 : 8
    const badY = wide ? 41 : 36
    const goodY = wide ? 81 : 72
    const pitch = wide ? 19 : 13.5
    rr(ctx, P.x, y, P.w, ch, 11)
    ctx.fillStyle = on ? 'rgba(255,255,255,0.98)' : 'rgba(255,255,255,0.45)'; ctx.fill()
    ctx.strokeStyle = on ? '#EF9A9A' : '#DDE5ED'; ctx.lineWidth = on ? 1.4 : 1; ctx.stroke()
    etxt(ctx, e.title, P.x + 12, y + (wide ? 17 : 16), { color: on ? C.red : '#B0BEC5', fs: 10.4, weight: 900 })
    if (on) {
      etxt(ctx, '✗', P.x + 18, y + badY, { color: C.red, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.bad, P.w - 48, 9.2).slice(0, 2).forEach((ln, k) => etxt(ctx, ln, P.x + 28, y + badY + k * pitch, { color: '#B71C1C', fs: 9.2, weight: 700 }))
      etxt(ctx, '✓', P.x + 18, y + goodY, { color: C.green, fs: 9.6, weight: 900, align: 'center' })
      wrap(ctx, e.good, P.w - 48, 9.4).slice(0, 2).forEach((ln, k) => etxt(ctx, ln, P.x + 28, y + goodY + k * pitch, { color: '#1B5E20', fs: 9.4, weight: 900 }))
    } else {
      etxt(ctx, '稍后揭晓…', P.x + 14, y + (wide ? 49 : 44), { color: '#B0BEC5', fs: 9, weight: 700 })
    }
    y += ch + gap
  })
  // 结论条
  const onC = t >= T3_CONC
  rr(ctx, P.x, y, P.w, 46, 11)
  ctx.fillStyle = onC ? 'rgba(232,245,233,0.97)' : 'rgba(255,255,255,0.5)'; ctx.fill()
  ctx.strokeStyle = onC ? '#66BB6A' : '#DDE5ED'; ctx.lineWidth = onC ? 1.5 : 1; ctx.stroke()
  if (onC) {
    etxt(ctx, '✓ 结论：误差允许范围内 mgh = ½mv²', P.x + P.w / 2, y + (wide ? 16 : 17), { color: '#1B5E20', fs: 11, weight: 900, align: 'center' })
    etxt(ctx, '阻力使 ΔEk 略小于 ΔEp；只有重力做功时机械能守恒', P.x + P.w / 2, y + (wide ? 35 : 33), { color: '#2E7D32', fs: 9.2, weight: 700, align: 'center' })
  } else {
    etxt(ctx, `易错辨析 ${T3_ERR.filter((x) => t >= x).length}/3 …`, P.x + P.w / 2, y + 23, { color: '#90A4AE', fs: 9.6, weight: 800, align: 'center' })
  }
  const nErr = T3_ERR.filter((x) => t >= x).length
  let msg
  let tone = 'warn'
  if (nErr === 0) { msg = '快问快答：下面三个说法错在哪里？'; tone = 'info' }
  else if (nErr === 1) { msg = '易错① 顺序反了：点 0 不是释放点 → mgh = ½mv² 失效'; tone = 'warn' }
  else if (nErr === 2) { msg = '易错② 速度只能从纸带读：v_n = (s_{n+1} − s_{n−1})/(2T)，不能用 gt 或相邻段平均'; tone = 'warn' }
  else if (!onC) { msg = '易错③ 质量 m 约去不必测；重锤选质量大、体积小的，减小阻力占比'; tone = 'warn' }
  else { msg = '结论：只有重力做功（阻力很小）时，机械能守恒：mgh = ½mv² ✓'; tone = 'ok' }
  drawEStatus(ctx, L, msg, tone)
}

/* ---------------- 总调度 ---------------- */
function drawScene(ctx, L, step, t, clock) {
  UI = L.tab1Wide ? UI_WIDE : 1
  setEnergyTextScale(UI)
  try {
    fillBg(ctx, L)
    if (step === 0) drawStep0(ctx, L, t, clock)
    else if (step === 1) drawStep1(ctx, L, t, clock)
    else if (step === 2) drawStep2(ctx, L, t, clock)
    else drawStep3(ctx, L, t, clock)
    drawTopBar(ctx, L, TOP_TITLE[step], CHIPS[step], RIGHT_TIP[step])
  } finally {
    UI = 1
    setEnergyTextScale(1)
  }
}

/* ================================================================== */
/* React 组件                                                          */
/* ================================================================== */
export default function EnergyConservationScene() {
  const { compact, portrait } = useStageLayout()
  // 与力学第 14–18 项一致：手机横屏用 clean 版式——演示区去掉上方步骤条/按钮，画布占满左侧，步骤与演示按钮收入右侧栏
  const cleanLandscape = compact && !portrait
  useHideMobileFit(cleanLandscape)

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)
  const compactRef = useRef(compact)
  compactRef.current = compact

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
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L0 = energyLayout(w, h)
        // 手机横屏画布很宽时启用「宽屏 UI」：器材右移到文字右侧，面板加宽，文字放大
        let L = L0
        if (L0.W > 900) {
          const pw = Math.min(500, L0.W - 420)
          L = { ...L0, tab1Wide: true, panelX: L0.right - pw - 14, panelW: pw }
        }
        const sc = L.k * dpr
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t, now / 1000)
        } catch (err) {
          // 首屏出错时把原因画出来，避免静默停帧
          ctx.fillStyle = '#B71C1C'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -280, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) {
        s.dinged = true
        ding(1)
      }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${Math.floor(s.t * 10)}`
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
      setLabKey((k) => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const t = s.t

  function primaryFn() {
    ensureAudio()
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
      cur.dinged = false
    } else {
      cur.t = d
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：装器材 → 接通电源 → 释放纸带看打点',
    '▶ 演示：放大纸带读 A、B 两点 → 中间时刻法求 v → 比 ΔEp 与 ΔEk',
    '▶ 演示：逐点算 Ek、Ep、E总 → 作 E–h 三线 → ½v²–h 斜率',
    '▶ 演示：三个易错说法逐条辨析 → 结论 mgh = ½mv²',
  ]
  const PRIMARY_RUN = [
    '正在演示：先通电、后释放，重锤拖着纸带下落…',
    '正在演示：读数条放大纸带，取点 A、B，中间时刻法算 v…',
    '正在演示：逐点落账 + E–h 三线（Ek 升、Ep 降、E总 近水平）…',
    '正在演示：易错 ①→②→③ 逐条揭晓 + 结论…',
  ]
  const CLEAN_IDLE = [
    '▶ 演示：接通电源 → 释放纸带',
    '▶ 演示：放大纸带 → 取点求 v',
    '▶ 演示：逐点算 → 作 E–h 三线',
    '▶ 演示：易错辨析 → 得出结论',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]
  const cleanPrimaryLabel = !s.run ? CLEAN_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  // 侧栏 live 卡（3 项）
  let liveItems
  if (step === 0) {
    const powered = t >= T_PWR && t < T_REL + T_FALL + 0.35
    const dispNow = t < T_REL ? 0 : t >= T_REL + T_FALL ? S_MAX : 0.5 * A_DEMO * Math.pow(clamp01((t - T_REL) / T_FALL) * T_REAL, 2)
    const nDots = t < T_REL ? 0 : Math.min(TAPE_DOTS, TAPE.dots.filter((d) => d.s <= dispNow + 1e-6).length)
    liveItems = [
      ['电源', powered ? '已接通 · 50 Hz' : t >= T_REL + T_FALL + 0.35 ? '已断开' : '未接通', powered ? C.green : C.gray],
      ['纸带点迹', t < T_REL ? '待释放' : `${nDots} / ${TAPE_DOTS} 个点`, t >= T_REL ? C.orange : C.gray],
      ['落点判据', t >= T_REL + T_FALL ? '点 0–1 间距 1.9 mm ✓' : '先通电，后释放', t >= T_REL + T_FALL ? C.green : C.blue],
    ]
  } else if (step === 1) {
    liveItems = [
      ['选点 A', t >= T1.A ? '点 2 · s_A = 0.77 cm' : '待读数…', t >= T1.A ? C.blue : C.gray],
      ['选点 B', t >= T1.B ? '点 10 · s_B = 19.24 cm' : '待读数…', t >= T1.B ? C.orange : C.gray],
      ['验证', t >= T1.cmp ? `ΔEk 小 ${PAIR.errPct.toFixed(2)}% ✓ 合格` : t >= T1.vB ? 'v_B 已算出 · 待比较' : t >= T1.vA ? 'v_A 已算出' : '—', t >= T1.cmp ? C.green : C.gray],
    ]
  } else if (step === 2) {
    const shown = Math.min(PICK_PTS.length, Math.floor(clamp01(t / T2_ROWS) * PICK_PTS.length + 1e-6))
    liveItems = [
      ['已录入', `${shown} / ${PICK_PTS.length} 个点`, shown >= PICK_PTS.length ? C.green : C.blue],
      ['½v²–h 斜率', t >= T2_ROWS ? `${SLOPE.toFixed(2)} m/s²（偏小 1.8%）` : '描点中…', t >= T2_ROWS ? C.green : C.gray],
      ['E总 变化', t >= T2_ROWS ? `只降 ${E_DROP_PCT.toFixed(1)}% → 近守恒 ✓` : '—', t >= T2_ROWS ? C.green : C.gray],
    ]
  } else {
    const nErr = T3_ERR.filter((x) => t >= x).length
    liveItems = [
      ['易错① 顺序', nErr >= 1 ? '先通电、后释放' : '待揭晓', nErr >= 1 ? C.red : C.gray],
      ['易错② 求 v', nErr >= 2 ? '中间时刻法 (s_后−s_前)/2T' : '待揭晓', nErr >= 2 ? C.red : C.gray],
      ['易错③ 质量', nErr >= 3 ? 'm 约去；重锤选重、小体积' : '待揭晓', nErr >= 3 ? C.red : C.gray],
    ]
  }

  const footNote = compact
    ? '口径：g 9.8、50 Hz、300 g 重锤、F_f 0.054 N → a 9.62；ΔEp/m 1.810 vs ΔEk/m 1.779 J/kg（误差 1.73%）；慢放，非真实时间'
    : `口径：自由落体法。g = 9.8 m/s²；电磁打点计时器 50 Hz（T = 0.02 s）；纸带 ${TAPE_DOTS} 个计时点（点 0 为释放点）；重锤 ${MASS_DEFAULT} g，阻力合力 F_f = 0.054 N → a = g − F_f/m = ${A_DEMO.toFixed(3)} m/s²（100 / 200 g → 9.260 / 9.530 m/s²）；读数 0.1 mm；v_n = (s_{n+1} − s_{n−1})/(2T)；验证 ΔEp/m = g·Δh 与 ΔEk/m = ½(v_B² − v_A²)，|误差| ≤ ${TOL_PCT}% 合格。画面慢放 ${(T_FALL / T_REAL).toFixed(1)}×，非真实时间。`
  const title = '验证机械能守恒定律'

  if (tab === 2) {
    return (
      <SceneShell
        title={title}
        tab={tab}
        onTabChange={changeTab}
        onReset={resetAll}
        tab1Label="📊 实验演示"
        tab2Label="🔧 自己动手"
        handsOn={HANDS_ON}
      >
        <NbEnergyLab key={labKey} />
      </SceneShell>
    )
  }

  return (
    <SceneShell
      title={title}
      tab={tab}
      onTabChange={changeTab}
      onReset={resetAll}
      tab1Label="📊 实验演示"
      tab2Label="🔧 自己动手"
    >
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(cleanLandscape ? styles.demoPaneClean : null), ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && !cleanLandscape && (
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
                style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {PRIMARY_IDLE[step]}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={{ ...styles.canvasAbs, ...(cleanLandscape ? styles.canvasAbsClean : null) }} />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={{ ...styles.sideScroll, ...(cleanLandscape ? styles.sideScrollClean : null) }}>
            <div style={{ ...styles.panelHead, ...(cleanLandscape ? styles.panelHeadClean : null) }}>
              <div>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 15.5 } : null), ...(cleanLandscape ? styles.panelTitleClean : null) }}>{compact ? '验证机械能守恒定律' : '⚙️ 验证机械能守恒定律'}</div>
                {!cleanLandscape && <div style={{ ...styles.panelSub, ...(compact ? { fontSize: 11 } : null) }}>{compact ? '打点计时器 · 纸带 · 中间时刻法' : '铁架台 + 打点计时器 + 重锤 + 纸带 · 中间时刻法 · E–h 三线'}</div>}
              </div>
            </div>

            {(!compact || cleanLandscape) && (
              <div style={cleanLandscape ? { ...styles.stepRow, ...styles.stepRowClean } : styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" data-step={i} style={i === step ? { ...styles.stepOn, ...(cleanLandscape ? styles.stepOnClean : null) } : { ...styles.stepBtn, ...(cleanLandscape ? styles.stepBtnClean : null) }} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null), ...(cleanLandscape ? styles.liveCardClean : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={{ ...styles.liveItem, ...(cleanLandscape ? styles.liveItemClean : null) }}>
                  <span>{k}</span>
                  <b style={{ color, fontWeight: 800, fontSize: cleanLandscape ? 10.5 : compact ? 10.2 : 15, whiteSpace: 'normal', lineHeight: 1.3 }}>{v}</b>
                </div>
              ))}
            </div>

            {cleanLandscape && (
              <button
                type="button"
                style={{ ...styles.primary, ...styles.primaryClean, ...(running ? styles.busy : null) }}
                disabled={running}
                onClick={primaryFn}
              >
                {cleanPrimaryLabel}
              </button>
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

          {!cleanLandscape && (
          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 8px' } : null) }}>
            <button
              type="button"
              style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={{ ...styles.footNote, ...(compact ? { fontSize: 9.5 } : null) }}>{footNote}</div>
          </div>)}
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
/* 样式（v2.2：全幅场景画布 + 加宽侧栏，与 ProjectileMotionScene 同一套） */
/* ================================================================== */
const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneClean: { padding: 0 },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 14, background: '#2B3136', touchAction: 'none', boxShadow: '0 2px 12px rgba(30,60,90,0.10)' },
  canvasAbsClean: { borderRadius: 0 },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 'clamp(400px, 34vw, 560px)', flex: '0 0 clamp(400px, 34vw, 560px)', minHeight: 0,
    background: 'linear-gradient(180deg, #FFFFFF 0%, #FAFCFE 100%)', borderLeft: '1px solid #DDE5ED',
    boxShadow: '-8px 0 24px rgba(38,50,56,0.06)', display: 'flex', flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: { width: '100%', flex: '1 1 auto', maxHeight: 'none', minHeight: 0, borderLeft: 'none', borderTop: '1px solid #DDE5ED', boxShadow: '0 -6px 18px rgba(38,50,56,0.10)' },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '16px 20px 12px', boxSizing: 'border-box' },
  sideScrollClean: { padding: '9px 11px 6px' },
  sideFooter: { flex: '0 0 auto', padding: '10px 20px 14px', borderTop: '1px solid #ECF1F6', background: '#FFFFFF' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10, marginBottom: 14 },
  panelHeadClean: { alignItems: 'center', marginBottom: 6 },
  panelTitle: { fontSize: 18, fontWeight: 900, color: '#1E2A32', letterSpacing: 0.2, lineHeight: 1.35 },
  panelTitleClean: { fontSize: 15, lineHeight: 1.25, whiteSpace: 'nowrap' },
  panelSub: { fontSize: 12.5, color: '#78909C', marginTop: 4, lineHeight: 1.5 },
  stepRow: { display: 'flex', gap: 7, marginBottom: 14, flexWrap: 'wrap' },
  stepRowClean: { display: 'grid', gridTemplateColumns: 'minmax(0,1fr) minmax(0,1fr)', gap: 5, marginBottom: 7 },
  stepBtn: { flex: '1 1 21%', border: '1px solid #D5DEE6', background: '#F8FAFC', color: '#546E7A', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EF,#FFEFD6)', color: '#E65100', borderRadius: 10, padding: '9px 4px', fontSize: 12.5, fontWeight: 800, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 2px 8px rgba(251,140,0,0.18)' },
  stepBtnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  stepOnClean: { flex: 'none', minWidth: 0, width: '100%', boxSizing: 'border-box', padding: '8px 2px', fontSize: 10.8, lineHeight: '16px', minHeight: 34, borderRadius: 8, overflow: 'hidden' },
  section: { borderTop: '1px solid #EEF2F6', padding: '11px 0 7px' },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 7, fontSize: 13.8, fontWeight: 800, letterSpacing: 0.3, marginBottom: 6 },
  sectionBar: { width: 4, height: 14, borderRadius: 2, flex: '0 0 auto' },
  sectionBody: { fontSize: 13.5, lineHeight: 1.8, color: '#37474F', whiteSpace: 'pre-wrap' },
  ol: { margin: 0, paddingLeft: 20 },
  ul: { margin: 0, paddingLeft: 19 },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, background: 'linear-gradient(180deg,#F8FBFF,#F1F6FB)', border: '1px solid #DFE9F3', borderRadius: 12, padding: '11px 13px', marginTop: 2, marginBottom: 4 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, 1fr)', padding: '7px 9px', gap: 6 },
  liveCardClean: { padding: '7px 8px', gap: 5, marginBottom: 0 },
  liveItemClean: { fontSize: 10, gap: 2, whiteSpace: 'nowrap' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 3, fontSize: 11.5, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: 'linear-gradient(180deg,#FFF8EC,#FFEFD6)', color: '#E65100', borderRadius: 11, padding: '12px 10px', fontSize: 14.5, fontWeight: 800, cursor: 'pointer', boxShadow: '0 2px 10px rgba(251,140,0,0.16)', lineHeight: 1.45 },
  primaryClean: { marginTop: 5, marginBottom: 7, padding: '8px 6px', fontSize: 11.5, lineHeight: 1.3, borderRadius: 9, boxSizing: 'border-box' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 8, fontSize: 11, lineHeight: 1.6, color: '#90A4AE', textAlign: 'left' },
}