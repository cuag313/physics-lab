import { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import InfoDock from '../ui/InfoDock'
import BuilderPalette from '../ui/BuilderPalette'
import BuilderSVG from '../simple3d/BuilderSVG.jsx'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { TYPES } from './electricSvgInstruments.js'
import { drawScene, ecLayout, ecGeom, loopGeom, smooth } from './voltAmpereMethodHSRig.js'
import {
  E, R_IN, RMAX, RA, RV, AMM_FS, VOLT_FS, RX_DEMO, RR_DEMO, RX_LIST, CRIT_RX,
  read, errPctOf, trial,
} from './voltAmpereMethodHSModel.js'

/**
 * VoltAmpereMethodHSScene — 高中：伏安法测电阻（电流表内接 / 外接）
 *
 * Tab1 📊 实验演示（暗场四步，两栏：左演示区 + 右六栏 RichText）
 *   ① 认识器材与两种接法：V 支路跨谁 —— 只跨 Rx = 外接；把 A 也抱住 = 内接
 *   ② 外接法测 100 Ω：I 偏大 → R测 偏小（−3.23%）
 *   ③ 内接法测 100 Ω：U 偏大 → R测 偏大（+0.50%）
 *   ④ 误差扫描 + 临界电阻 39 Ω + 试触法
 *   画布可点开关、拖滑片（手动不劫持自动演示）
 * Tab2 🔧 自己动手：BuilderSVG 自由搭建台（1:1 器材），本项按「Tab2 开工体检」
 *   正名（电流表 / 灵敏电流计 / 电阻 5Ω）+ 补 10 Ω、15 Ω 定值电阻 + hint 重写
 */

const f1 = (v) => v.toFixed(1)
const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* ==================== 时间轴 ==================== */
const DUR = [9.6, 10.6, 10.6, 11.2]
const TL0 = { P: [0.5, 1.6, 2.7, 3.8, 4.9, 6.0] }
const TL1 = { CLOSE: 0.7, CLOSE1: 0.9, R0: 0.9, R1: 2.7, U: 3.1, I: 4.0, R: 4.8, E: 5.8, CONC: 8.8 }
const TL2 = { CLOSE: 0.7, CLOSE1: 0.9, R0: 0.9, R1: 2.7, U: 3.1, I: 4.0, R: 4.8, E: 5.8, CONC: 8.8 }
const TL3 = { CUR0: 0.9, CUR1: 3.2, SCAN: [3.5, 4.0, 4.5, 5.0, 5.5], CRIT: 6.2, RULER: 7.0, TRIAL: 8.0, CONC: 9.6 }
const TL = { T1: TL1, T2: TL2, ...TL3 }

const TOP_TITLE = [
  '① 认识器材与两种接法：电压表「抱住谁」',
  '② 电流表外接：V 只跨 Rx，V 分流 → I 偏大 → R测 偏小',
  '③ 电流表内接：V 跨 Rx + A，A 分压 → U 偏大 → R测 偏大',
  '④ 误差扫描：临界电阻判断该用哪种接法',
]
const STEPS = [{ short: '① 认器材' }, { short: '② 外接法' }, { short: '③ 内接法' }, { short: '④ 选接法' }]

const OUT = read('outer', RX_DEMO, RR_DEMO)
const INN = read('inner', RX_DEMO, RR_DEMO)
const TRIAL = trial(RX_DEMO, RR_DEMO)

const CHIPS = [
  [`E = ${f2(E)} V`, `滑变 0 ~ ${RMAX} Ω`, `R_A = ${RA} Ω`, `R_V = ${RV / 1000} kΩ`, `临界 ${CRIT_RX.toFixed(1)} Ω`],
  [`外接：V 只跨 Rx`, `I测 = Ix + Iv`, `R测 = Rx∥R_V`, `Rx = ${RX_DEMO} Ω`],
  [`内接：V 跨 Rx + A`, `U测 = Ux + U_A`, `R测 = Rx + R_A`, `Rx = ${RX_DEMO} Ω`],
  [`ε外 = −Rx/(Rx+R_V)`, `ε内 = +R_A/Rx`, `临界 Rx* ≈ ${CRIT_RX.toFixed(1)} Ω`, `大内小外`],
]

const STEP_CANVAS = [
  [
    '回路：电池组 → 开关 → 待测电阻 Rx → 电流表 A → 滑动变阻器 → 回电池组（一条串联回路）',
    '两种接法只差一件事：电压表 V 的两根引线跨在哪里',
    '外接（实线）：V 只跨 Rx 两端 —— 电流表在 V 的测量范围之外',
    '内接（虚线）：V 跨 Rx + A 两端 —— 把电流表也「抱住」了',
  ],
  [
    '合上开关前，滑片在阻值最大端（R₁ = 10.0 Ω），保护电路',
    `闭合后把滑片移到 R₁ ≈ ${f1(RR_DEMO)} Ω：电压表 U = ${f2(OUT.U)} V（准），电流表 I = ${f3(OUT.I)} A`,
    `I 里多了一份电压表分流 I_v ⇒ I 偏大 ⇒ R测 = ${f2(OUT.Rmeas)} Ω < ${RX_DEMO} Ω`,
    `相对误差 ε = −Rx/(Rx+R_V) = ${OUT.errPct.toFixed(2)}%（偏小）`,
  ],
  [
    '把电压表的两根引线改接到「Rx + 电流表」两端（内接），滑片位置不变',
    `电压表 U = ${f2(INN.U)} V（= Ux + U_A，偏大），电流表 I = ${f3(INN.I)} A（准）`,
    `U 里多了一份电流表分压 U_A ⇒ U 偏大 ⇒ R测 = ${f2(INN.Rmeas)} Ω > ${RX_DEMO} Ω`,
    `相对误差 ε = +R_A/Rx = +${INN.errPct.toFixed(2)}%（偏大）—— 同一只电阻，误差方向反过来`,
  ],
  [
    '把两种误差公式画成曲线：Rx 越大，外接越偏小；Rx 越大，内接越偏大',
    `两条曲线交于 Rx* ≈ ${CRIT_RX.toFixed(1)} Ω（= √(R_A·R_V)），此时两种接法误差一样（各 ${Math.abs(errPctOf('outer', CRIT_RX)).toFixed(2)}%）`,
    `Rx < ${CRIT_RX.toFixed(1)} Ω 用外接（${RX_LIST[0]} Ω：外接 ${errPctOf('outer', 5).toFixed(2)}% vs 内接 +${errPctOf('inner', 5).toFixed(1)}%）`,
    `Rx > ${CRIT_RX.toFixed(1)} Ω 用内接；临界附近用试触法：ΔI/I = ${(TRIAL.dI * 100).toFixed(2)}% ≫ ΔU/U = ${(TRIAL.dU * 100).toFixed(2)}% ⇒ 用内接`,
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '掌握伏安法测电阻的**两种接法**，弄清**电表内阻**带来的系统误差方向，会用**临界电阻**与**试触法**选择接法。',
  principle: [
    '**① 原理**：`R = U/I`。电压表测 U、电流表测 I，比值即测得电阻。',
    '**② 电表不是理想的**：电流表有内阻 `R_A`（本课取 0.5 Ω），电压表有内阻 `R_V`（取 3 kΩ），接入后会分压 / 分流。',
    '**③ 外接法**：V 只并在 Rx 两端 → `I测 = Ix + Iv`（偏大）、`U测 = Ux`（准）⇒ `R测 = Rx∥R_V < Rx`，`ε外 = −Rx/(Rx+R_V)`。',
    '**④ 内接法**：V 并在 Rx + A 两端 → `U测 = Ux + U_A`（偏大）、`I测 = Ix`（准）⇒ `R测 = Rx + R_A > Rx`，`ε内 = +R_A/Rx`。',
    `**⑤ 临界电阻**：令 |ε外| = |ε内| 解 \`Rx² − R_A·Rx − R_A·R_V = 0\` ⇒ \`Rx* ≈ √(R_A·R_V) = ${CRIT_RX.toFixed(1)} Ω\`。`,
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：电池组（E = ${f2(E)} V，r = ${R_IN} Ω）、开关、滑动变阻器（${RMAX} Ω 2 A，**限流**接法）、待测电阻 Rx = ${RX_DEMO} Ω（另配 ${RX_LIST.join(' / ')} Ω 五档扫描）、电流表（量程 ${AMM_FS} A，内阻 ${RA} Ω）、电压表（量程 ${f1(VOLT_FS)} V，内阻 ${RV / 1000} kΩ）。`,
    '**② Tab2（自己动手）**：电池组、蓄电池、开关、电阻 5 Ω / 10 Ω / 15 Ω、滑变（0 ~ 10 Ω）、电流表（0.6 A / 3 A）、灵敏电流计、电压表、灯泡，自由连线搭建。',
    `**③ 口径（重要）**：Tab1 为了让误差看得见，按**实验室真实教学表**取 R_A = ${RA} Ω、R_V = ${RV / 1000} kΩ；Tab2 引擎（\`CFG\`）按**理想表**处理（0.01 Ω / 10 MΩ）。两处各自自洽，不混写。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：6 件器材依次点亮 —— **电池组 → 开关 → 滑动变阻器 → 待测电阻 Rx → 电流表 → 电压表**。',
      '看清两种接法的唯一区别：**电压表的两根引线跨在哪里**（实线只跨 Rx = 外接；虚线跨 Rx + A = 内接）。',
      '记住口径：**R_A = 0.5 Ω、R_V = 3 kΩ**，临界电阻 **39.0 Ω** —— 后面所有判断都从这三个数来。',
    ],
    [
      '点「▶ 演示」：滑片在阻值最大端闭合开关，再移到 **R₁ ≈ 1.0 Ω**。',
      `读两表：**U = ${f2(OUT.U)} V**（准）、**I = ${f3(OUT.I)} A**（含电压表分流 I_v，偏大）。`,
      `算 R测 = U/I = **${f2(OUT.Rmeas)} Ω** < ${RX_DEMO} Ω ⇒ 外接法使 R测 **偏小**（误差 ${OUT.errPct.toFixed(2)}%）。`,
    ],
    [
      '点「▶ 演示」：把电压表引线改接到 **Rx + 电流表** 两端（内接），滑片位置不变。',
      `读两表：**U = ${f2(INN.U)} V**（含电流表分压 U_A，偏大）、**I = ${f3(INN.I)} A**（准）。`,
      `算 R测 = U/I = **${f2(INN.Rmeas)} Ω** > ${RX_DEMO} Ω ⇒ 内接法使 R测 **偏大**（误差 +${INN.errPct.toFixed(2)}%）。`,
    ],
    [
      '看误差曲线：**ε外 恒为负、ε内 恒为正**，两条曲线只交一次 —— 交点就是临界电阻。',
      `临界 **Rx* ≈ ${CRIT_RX.toFixed(1)} Ω**：小于它用**外接**，大于它用**内接**（口诀「大内小外」）。`,
      `临界附近分不清时用**试触法**：Rx = ${RX_DEMO} Ω 时 ΔU/U = ${(TRIAL.dU * 100).toFixed(2)}%、ΔI/I = ${(TRIAL.dI * 100).toFixed(2)}% —— 电流表变化大 ⇒ 用内接。`,
    ],
  ],
  notes: [
    [
      '**电流表串联**在回路里、**电压表并联**在它要测的那一段两端；电表正负柱不能接反。',
      '滑动变阻器「**一上一下**」限流接入：接 **A（下左）+ D（上右）** 两柱，B、C 两柱空着；闭合开关前滑片置**阻值最大处**。',
      '换接法（改 V 引线）时**先断开开关**，不能带电改线。',
    ],
    [
      '外接法的误差来源是**电压表分流**：R_V 越大、Rx 越小，I_v 占比越小，误差越小。',
      `本组读数 U = ${f2(OUT.U)} V < ${f1(VOLT_FS)} V、I = ${f3(OUT.I)} A < ${AMM_FS} A，都在量程内。`,
      '不能拿「两次测量平均」的办法消除系统误差 —— 内外接的误差方向相反，取平均只会掩盖问题。',
    ],
    [
      '内接法的误差来源是**电流表分压**：R_A 越小、Rx 越大，U_A 占比越小，误差越小。',
      '内接法测得的 R测 可**修正**：`Rx = R测 − R_A`（R_A 已知时能修回来）；外接法要修正需知道 R_V 与并联关系。',
      '换接法后**滑片要重新确认**：两次要在同一 R₁ 下比较，读数才有可比性。',
    ],
    [
      '「大电阻用内接、小电阻用外接」里的**大/小是与 √(R_A·R_V) 比**，不是凭感觉说「这个电阻挺大」。',
      '临界附近（±5%）两种接法误差接近，**必须试触**：看两表读数变化幅度，避开变化大的那只表。',
      '本课只做**限流**电路；分压接法（滑变三柱）另课再讲。',
    ],
  ],
  conclusion: [
    '两种接法只差**电压表跨在哪里**：只跨 Rx = 外接（V 分流 → I 偏大 → R测 偏小）；跨 Rx + A = 内接（A 分压 → U 偏大 → R测 偏大）。',
    `外接法实测：Rx = ${RX_DEMO} Ω → U = ${f2(OUT.U)} V、I = ${f3(OUT.I)} A、R测 = ${f2(OUT.Rmeas)} Ω，误差 **${OUT.errPct.toFixed(2)}%**（偏小）。`,
    `内接法实测：同一只电阻 → U = ${f2(INN.U)} V、I = ${f3(INN.I)} A、R测 = ${f2(INN.Rmeas)} Ω，误差 **+${INN.errPct.toFixed(2)}%**（偏大）—— 方向正好相反。`,
    `选择判据：**Rx < ${CRIT_RX.toFixed(1)} Ω 用外接，Rx > ${CRIT_RX.toFixed(1)} Ω 用内接**（临界 = √(R_A·R_V)）；临界附近用试触法。`,
  ],
  primaryIdle: ['▶ 演示：认识器材与两种接法', '▶ 演示：外接法测 100 Ω', '▶ 演示：内接法测 100 Ω', '▶ 演示：误差扫描与选法'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：E = ${f2(E)} V、r = ${R_IN} Ω（引擎 CFG）；滑变 ${RMAX} Ω（限流，一上一下）；电流表 R_A = ${RA} Ω、电压表 R_V = ${RV / 1000} kΩ（真实教学表，非引擎理想表）；演示 Rx = ${RX_DEMO} Ω、R₁ = ${f1(RR_DEMO)} Ω。外接 I = ${f3(OUT.I)} A、U = ${f2(OUT.U)} V、R测 = ${f2(OUT.Rmeas)} Ω（ε = ${OUT.errPct.toFixed(2)}%）；内接 I = ${f3(INN.I)} A、U = ${f2(INN.U)} V、R测 = ${f2(INN.Rmeas)} Ω（ε = +${INN.errPct.toFixed(2)}%）。临界 Rx* = √(R_A·R_V) ≈ ${CRIT_RX.toFixed(1)} Ω。画面可点开关、拖滑片（「▶ 演示」或切步恢复自动）。`
const FOOT_COMPACT = `E = ${f2(E)} V、滑变 ${RMAX} Ω；R_A = ${RA} Ω、R_V = ${RV / 1000} kΩ。外接 R测 = ${f2(OUT.Rmeas)} Ω（${OUT.errPct.toFixed(2)}%）；内接 R测 = ${f2(INN.Rmeas)} Ω（+${INN.errPct.toFixed(2)}%）；临界 ${CRIT_RX.toFixed(1)} Ω：小外大内。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十一章 电学实验 · 伏安法测电阻（电流表内接 / 外接）'

/* InfoDock 不解析 Markdown：提示文案里一律用「」强调，别写 ** */
const HINT_FULL = '点右侧器材加入 → 拖拽移动 → 点接线柱连线。「先做外接」：电池组 — 开关 — 滑变（一上一下）— 电流表（接 0.6A 柱）— 电阻 5Ω 串成一条回路，电压表（接 3V 柱）只并在电阻两端；闭合开关、滑片从阻值最大处往小调，记 3 组 U、I，算 R测。「再做内接」：把电压表改接到「电阻 + 电流表」两端（先断开开关），同样位置再测 3 组。两种接法的 R测 都约 5.0 Ω（台上电表接近理想表，差别很小）；真实实验里为什么外接偏小、内接偏大，看第 ① 页第 ④ 步的误差曲线。换 10Ω / 15Ω 再各测一组。'
/* 手机横屏卡片只有一小块：去掉长解释，并加一句「一件一件加」的摆放提醒
   （手机可见网格只有两三格，连着加会叠在一起） */
const HINT_COMPACT = '一件一件加：加一件先拖到位置，再加下一件，否则会叠在一起。「外接」：电池组 — 开关 — 滑变 — 电流表（接 0.6A 柱）— 电阻 5Ω 串成回路，电压表（接 3V 柱）只并在电阻两端；合闸、滑片从阻值最大处往小调，记 3 组 U、I。「内接」：电压表改接「电阻 + 电流表」两端再测。外接偏小、内接偏大为什么相反，看 ① 页第 ④ 步。'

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
      const o = ac.createOscillator(); const gn = ac.createGain()
      o.type = 'sine'; o.frequency.value = f
      gn.gain.setValueAtTime(0, t0 + delay)
      gn.gain.linearRampToValueAtTime(g, t0 + delay + 0.012)
      gn.gain.exponentialRampToValueAtTime(0.001, t0 + delay + d)
      o.connect(gn); gn.connect(ac.destination)
      o.start(t0 + delay); o.stop(t0 + delay + d + 0.02)
    }
    if (kind === 'ok') mk(1568, 0.12, 0.06)
    else mk(2093, 0.14, 0.05)
  } catch { /* 忽略音频错误 */ }
}

/* ==================== 状态机 ==================== */
const R_TARGET = RR_DEMO / RMAX      // 滑片目标位置 0.1

function stateOf(step, t, user) {
  const TLx = step === 1 ? TL1 : step === 2 ? TL2 : null
  let lever = 0
  if (TLx) lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TLx.CLOSE) / (TLx.CLOSE1 - TLx.CLOSE))
  const on = lever >= 0.999
  let r = 1
  if (TLx) {
    r = user.r !== null
      ? clamp01(user.r)
      : t <= TLx.R0 ? 1 : t >= TLx.R1 ? R_TARGET : 1 + (R_TARGET - 1) * smooth((t - TLx.R0) / (TLx.R1 - TLx.R0))
  }
  const Rr = r * RMAX
  let ramp = 1
  if (TLx && on && user.sw === null) ramp = clamp01((t - TLx.CLOSE1) / 0.35)
  const method = step === 2 ? 'inner' : 'outer'
  const base = read(method, RX_DEMO, Rr)
  const I = on ? base.I * ramp : 0
  const U = on ? base.U * ramp : 0
  const reading = { ...base, I, U }
  const hlIdx = step === 0 ? (t >= TL0.P[0] ? TL0.P.filter((v) => t >= v).length - 1 : -1) : -1
  return { lever, on, r, Rr, ramp, I, U, method, reading, hlIdx, manual: user.sw !== null || user.r !== null }
}

/* ==================== 组件 ==================== */
function thumb(type) {
  const t = TYPES[type]
  if (!t) return null
  const svg = t.render(
    { id: `pal-${type}`, closed: true, showRead: false, f: 0.4 },
    { bright: 0.55, frac: 0.35, I: 0, f: 0.4, rays: false }
  )
  return <span dangerouslySetInnerHTML={{ __html: svg }} />
}

export default function VoltAmpereMethodHSScene() {
  const { compact, portrait } = useStageLayout()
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
      s.clock += dt
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const done = s.run && s.t >= DUR[s.step]
      const ui = stateOf(s.step, s.t, s)
      if (ui.on) s.flow += dt * (18 + 360 * ui.I)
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
          drawScene(ctx, L, s.step, s.t, { ...ui, flow: s.flow, pills: pillsFor(s.step) }, {
            clock: s.clock, TL, title: TOP_TITLE[s.step], chips: CHIPS[s.step],
            captions: STEP_CANVAS[s.step], captionDur: DUR[s.step],
          })
        } catch (err) {
          ctx.fillStyle = '#FF8A80'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      if (s.run && done && !s.dinged) { s.dinged = true; ding('ok') }
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) { lastKey.current = key; flushSync(bump) }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function pillsFor(step) {
    /* 药丸只放「这一步的判断结论」，量值和阈值已经在顶部 chips 与右侧 live 卡里，
       原来两边重复（R_A / R_V / 临界 / 外接·内接 各写两遍） */
    if (step === 0) return [['V 只抱 Rx → 外接', '#A5D6A7'], ['V 连 A 一起抱 → 内接', '#90CAF9'], ['真实表都有内阻', '#FFD54F']]
    if (step === 1) return [['电流表外接', '#A5D6A7'], ['U 准', '#7DD3FC'], ['I 偏大', '#FF8A80'], ['R测 偏小', '#FFD54F']]
    if (step === 2) return [['电流表内接', '#FFAB91'], ['I 准', '#7DD3FC'], ['U 偏大', '#FF8A80'], ['R测 偏大', '#FFD54F']]
    return [[`临界 ${CRIT_RX.toFixed(1)} Ω`, '#FFD54F'], ['小电阻→外接', '#A5D6A7'], ['大电阻→内接', '#FFCC80'], [`试触 ΔI/I = ${(TRIAL.dI * 100).toFixed(1)}%`, '#90CAF9']]
  }

  function chooseStep(i) {
    const s = S.current
    s.step = i; s.t = 0; s.run = false; s.dinged = false; s.sw = null; s.r = null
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
    if (S.current.tab === 2) { builderRef.current?.reset(); bump(); return }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const t = s.t
  const ui = stateOf(step, t, s)

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0; cur.run = true; cur.dinged = false; cur.sw = null; cur.r = null
      dragRef.current = false
    } else {
      cur.t = d; cur.run = true
    }
    lastKey.current = ''
    bump()
  }

  const onCanvasDown = useCallback((e) => {
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 1 && cur.step !== 2) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = loopGeom(G)
    const sc = LG.s
    if (Math.abs(dx - LG.swX) <= LG.hSw + 12 * sc && Math.abs(dy - LG.yB) <= 26 * sc) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.sw = !st.on
      lastKey.current = ''
      bump()
      return
    }
    const onSlider = dx >= LG.bxL - 14 * sc && dx <= LG.bxR + 14 * sc && dy >= LG.yT - 16 * sc && dy <= LG.yBox + 16 * sc
    if (!onSlider) return
    if (e.preventDefault) e.preventDefault()
    try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
    dragRef.current = true
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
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
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  /* 侧栏 live 卡（与画布读数同源） */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['电流表内阻 R_A', `${RA} Ω`, '#B26A00', 'R_A'],
      ['电压表内阻 R_V', `${RV / 1000} kΩ`, '#B26A00', 'R_V'],
      ['临界电阻 Rx*', `${CRIT_RX.toFixed(1)} Ω`, '#E65100', '临界'],
    ]
  } else if (step === 1 || step === 2) {
    const rcur = ui.reading
    liveItems = [
      ['电压 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', 'U'],
      ['电流 I', `${f3(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['R测（误差）', ui.on ? `${f2(rcur.Rmeas)} Ω（${rcur.errPct >= 0 ? '+' : ''}${rcur.errPct.toFixed(2)}%）` : '—', ui.on ? (step === 1 ? '#C62828' : '#E65100') : '#78909C', 'R测'],
    ]
  } else {
    const e5 = errPctOf('outer', 5)
    const e200 = errPctOf('inner', 200)
    liveItems = [
      ['临界电阻 Rx*', `${CRIT_RX.toFixed(1)} Ω`, '#E65100', '临界'],
      ['5 Ω 档', `外接 ${e5.toFixed(2)}%`, '#2E7D32', '5Ω'],
      ['200 Ω 档', `内接 +${e200.toFixed(2)}%`, '#E65100', '200Ω'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '伏安法测电阻（内接/外接）'

  if (tab === 2) {
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <div style={{ display: 'flex', flexDirection: 'row', flex: 1, minHeight: 0, width: '100%' }}>
          <BuilderSVG ref={builderRef} wireColor={s.wireColor} />
          <InfoDock
            align="left"
            offset={{ left: 26, top: 26 }}
            hint={compact ? HINT_COMPACT : HINT_FULL}
            hintTitle="操作说明"
            /* 手机上这块卡片几乎盖住整个桌面，默认收起，点「操作说明」再看 */
            defaultOpen={compact ? null : 'hint'}
          />
          <BuilderPalette
            side="right"
            items={[
              { type: 'battery', name: '电池组', icon: thumb('battery') },
              { type: 'accumulator', name: '蓄电池', icon: thumb('accumulator') },
              { type: 'switch', name: '开关', icon: thumb('switch') },
              { type: 'resistor5', name: '电阻 5Ω', icon: thumb('resistor5') },
              { type: 'resistor10', name: '电阻 10Ω', icon: thumb('resistor10') },
              { type: 'resistor15', name: '电阻 15Ω', icon: thumb('resistor15') },
              { type: 'rheostat', name: '滑变', icon: thumb('rheostat') },
              { type: 'ammeterA', name: '电流表', icon: thumb('ammeterA') },
              { type: 'ammeter', name: '灵敏电流计', icon: thumb('ammeter') },
              { type: 'voltmeter', name: '电压表', icon: thumb('voltmeter') },
              { type: 'bulb', name: '灯泡', icon: thumb('bulb') },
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
    <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
      <div className="dm-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="dm-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button key={item.short} type="button" data-step={i} style={{ ...styles.railBtn, ...(i === step ? styles.railOn : null) }} onClick={() => chooseStep(i)}>
                  {item.short}
                </button>
              ))}
              <button type="button" data-act="primary" style={{ ...styles.railBtn, ...styles.railGo, ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
                {running ? '演示中…' : done ? '↺ 再演示' : '▶ 演示'}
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
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '伏安法测电阻（内外接）' : '⚡ 伏安法测电阻 · 内接 / 外接'}</div>
                {/* 手机横屏右栏只有 ~330 px 高：副标题那行省掉（R_A/R_V/临界 画布 chips 与 live 卡里都有），
                    把高度让给「操作步骤」正文 */}
                {!compact && <div style={styles.panelSub}>{RIGHT_TIP}</div>}
              </div>
              {!compact && <span style={styles.badge}>电学 · 误差分析</span>}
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
            {/* 手机横屏右栏只有 200 px 高：说明注释挪进可滚动区，别让它跟大按钮抢地方 */}
            {compact && <div style={{ ...styles.footNote, fontSize: 9.5 }}>{footNote}</div>}
          </div>

          {/* 手机横屏右下角浮着「⤢ 全览」，按钮区往上让 54 px，否则橙色大按钮右下角被压住 */}
          <div style={{ ...styles.sideFooter, ...(compact ? { padding: '6px 12px 54px' } : null) }}>
            <button type="button" data-act="primary" style={{ ...styles.primary, ...(compact ? { fontSize: 12.5, padding: '7px 10px' } : null), ...(running ? styles.busy : null) }} disabled={running} onClick={primaryFn}>
              {primaryLabel}
            </button>
            {!compact && <div style={styles.footNote}>{footNote}</div>}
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
/* 样式（与电学暗场模板同一套）                                            */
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
