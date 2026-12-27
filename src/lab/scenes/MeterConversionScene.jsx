import { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { drawScene, ecLayout, ecGeom, calGeom, smooth } from './meterConversionRig.js'
import { efLayout } from './electricFieldRig.js'
import {
  drawT2, slotOf, keysOf, NAMES, DESC, canvasCM as cmOfCanvas, cmToCanvas,
} from './meterConversionBench.js'
import {
  IG, RG, UG, E_AMP, RHEO_MAX, A_SET, V_SET,
  RsFor, RfFor, RconvAmp, RconvVolt,
  ampCircuit, voltCircuit, ampPoints, voltPoints, ampRange, rrOfRatio, PASS_PCT,
} from './meterConversionModel.js'

/**
 * MeterConversionScene — 高中「电表改装与校准」
 *
 * Tab1 📊 实验演示（暗场四步，两栏：左演示区 + 右六栏 RichText）
 *   ① 认识表头 G（1 mA / 0.1 V 的量程墙）
 *   ② 改装电流表：并 Rs，量程 ×600、内阻 ÷600
 *   ③ 改装电压表：串 Rf，量程 ×30、内阻 ×30
 *   ④ 校准：滑变限流 + 两只表同读，δ 判合格（滑到 0 Ω 会打表，真会烧）
 * Tab2 🔧 自己动手：1:1 实物校准台（电池组/单刀开关/四柱滑变/两只表 + 记录表 + 偏差图）
 *
 * 物理一律走 meterConversionModel（真解算），不再用线性插值假电流。
 */

const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))

/* ==================== Tab1 时间轴 ==================== */
const DUR = [8.8, 9.6, 9.6, 11.4]
const TL0 = { NEEDLE: [0.6, 2.6], WALL: 4.4 }
const TL1 = { SPLIT0: 1.4, SPLIT1: 3.4, DIAL: 4.2, CONC: 6.4 }
const TL2 = { CHAIN0: 1.4, CHAIN1: 3.4, DIAL: 4.2, CONC: 6.4 }
const TL3 = {
  CLOSE: 0.7, CLOSE1: 0.9, R0: 1.0, R1: 3.0,
  PT: [3.6, 5.0, 6.4, 7.8], JUDGE: 9.4,
}
const TL = { ...TL0, ...TL1, ...TL2, ...TL3 }

const TOP_TITLE = [
  '① 认识表头 G：它只能吃 1 mA / 0.1 V',
  '② 改装电流表：表头并一个小电阻 Rs 分流',
  '③ 改装电压表：表头串一个大电阻 Rf 分压',
  '④ 校准：滑变限流 + 标准表比对，δ 判合格',
]
const STEPS = [{ short: '① 认表头' }, { short: '② 改电流表' }, { short: '③ 改电压表' }, { short: '④ 校准' }]

const AMP0 = ampCircuit({ Ifs: A_SET[0], rr: 4.68 })
const RANGE06 = ampRange(A_SET[0])

const CHIPS = [
  [`Ig = 1.0 mA`, `Rg = ${RG} Ω`, `Ug = ${f3(UG)} V`, '量程墙：再大就烧'],
  [`Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω`, `n = ${(A_SET[0] / IG).toFixed(0)}`, `R内 = ${RconvAmp(A_SET[0]).toFixed(3)} Ω`],
  [`Rf = ${RfFor(3)} Ω`, `n = ${(3 / UG).toFixed(0)}`, `RV = ${RconvVolt(3)} Ω`, '15 V 档 Rf = 14.9 kΩ'],
  [`E = ${f2(E_AMP)} V`, `滑变 0 ~ ${RHEO_MAX} Ω`, `0 Ω 时 ${RANGE06.Imax.toFixed(1)} A`, `|δ| ≤ ${PASS_PCT}% 合格`],
]

const STEP_CANVAS = [
  [
    '表头 G 就是一只小量程电流表：满偏电流 Ig = 1.0 mA，内阻 Rg = 100 Ω',
    `所以它两端最多只能承受 Ug = Ig·Rg = ${f3(UG)} V —— 这是「量程墙」`,
    '量程墙外面的大电流、大电压，它一个也吃不下：超了线圈就烧',
    '改装不是换表头，而是给表头配「帮手电阻」：并一个分流、串一个分压',
  ],
  [
    '改装电流表：在表头两端并一个很小的分流电阻 Rs',
    `n = I/Ig = ${(A_SET[0] / IG).toFixed(0)} 倍（0.6 A 档），Rs = Rg/(n−1) = ${RsFor(A_SET[0]).toFixed(4)} Ω`,
    `I = Ig + Is：表头只走 1 mA，其余 ${f3(A_SET[0] - IG)} A 从 Rs 走`,
    `内阻从 ${RG} Ω 降到 Rs∥Rg = ${RconvAmp(A_SET[0]).toFixed(3)} Ω —— 量程变大、内阻变小`,
  ],
  [
    '改装电压表：把表头和一个很大的分压电阻 Rf 串联',
    `n = U/Ug = ${(3 / UG).toFixed(0)} 倍（3 V 档），Rf = U/Ig − Rg = ${RfFor(3)} Ω`,
    `U 分两段：表头只分到 ${f3(UG)} V，其余 ${f3(3 - UG)} V 压在 Rf 上`,
    `内阻变成 Rg + Rf = ${RconvVolt(3)} Ω —— 量程变大、内阻也变大`,
  ],
  [
    '校准：改装表与标准表串在同一回路，滑变限流，让电流从最小往满偏走',
    `标准表读数是「真值」，改装表读数是「被检值」，δ = (I′ − I)/I × 100%`,
    `本台 0.6 A 档可达 ${RANGE06.Imin.toFixed(3)} ~ ${RANGE06.Imax.toFixed(2)} A：滑片拧到 0 Ω 会打表，必须先置最大阻值`,
    `取 25/50/75/100% 满偏四个点，|δ| ≤ ${PASS_PCT}% 判合格`,
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '弄清**表头改装**的两条路（并分流 / 串分压），会用**标准表比对**校准改装表并按**偏差 δ** 判合格。',
  principle: [
    '**① 表头**：Ig = 1.0 mA、Rg = 100 Ω ⇒ Ug = Ig·Rg = 0.100 V。它只能测这么小的电流和电压。',
    '**② 改装电流表**：并 `Rs`，让大部分电流从 Rs 走 ⇒ `Rs = Rg/(n−1)`，`n = I/Ig`；`I = Ig + Is`。改装后内阻 `R内 = Rs∥Rg = Rg/n`（变小）。',
    '**③ 改装电压表**：串 `Rf`，让大部分电压落在 Rf 上 ⇒ `Rf = U/Ig − Rg`，`n = U/Ug`；`U = Ug + U_Rf`。改装后内阻 `RV = Rg + Rf = U/Ig`（变大）。',
    '**④ 校准**：改装表与标准表**串在同一回路**（电压表则并），同一被测量同时读数；`δ = (读数 − 真值)/真值 × 100%`，`|δ| ≤ 2.5%` 判合格。',
    '**⑤ 为什么必须校准**：Rs / Rf 是绕制出来的，实际值与标称值总有偏差；Rs 偏大 → 分流变弱 → 读数偏大；Rf 偏大 → 分压过多 → 读数偏小。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（演示）**：电池组 ${f2(E_AMP)} V（r = 0.1 Ω）、单刀开关、滑动变阻器 ${RHEO_MAX} Ω（限流，一上一下）、改装表（0.6 A 档，Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω）、标准电流表（真值）。`,
    '**② Tab2（自己动手）**：电池组 3 V / 学生电源 6 V、单刀开关、滑动变阻器 20 Ω（四柱 A/B/C/D）、改装电流表 / 改装电压表、标准电流表 / 标准电压表、分流电阻 Rs、分压电阻 Rf。',
    '**③ 口径**：表头 Ig = 1.0 mA、Rg = 100 Ω；标准表内阻 0.05 Ω，视为真值；电流表台 3 V 电池组，电压表台 6 V 学生电源（3 V 档要校到满偏，电源必须高于 3 V）。',
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：表头指针从 0 走到满偏 1.0 mA。',
      `看清三个数：**Ig = 1.0 mA**、**Rg = ${RG} Ω**、**Ug = ${f3(UG)} V** —— 全课的推算都从这三个数出发。`,
      '记住「量程墙」：再大的电流/电压进来，表头就烧了，所以必须改装。',
    ],
    [
      '点「▶ 演示」：表头两端并上分流电阻 **Rs**，总电流 I 分成 Ig 与 Is 两支。',
      `0.6 A 档：**n = 600**、**Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω**、表头只走 1 mA，其余 0.599 A 走 Rs。`,
      `表盘刻度改成 0 ~ 0.6 A，内阻变成 **${RconvAmp(A_SET[0]).toFixed(3)} Ω**（原 100 Ω）—— 量程变大、内阻变小。`,
    ],
    [
      '点「▶ 演示」：表头串上分压电阻 **Rf**，是「串联」不是并联（并了会短路表头）。',
      `3 V 档：**n = 30**、**Rf = ${RfFor(3)} Ω**、表头只分到 0.100 V，其余 2.900 V 压在 Rf 上。`,
      `表盘刻度改成 0 ~ 3 V，内阻变成 **${RconvVolt(3)} Ω** —— 量程变大、内阻也变大。`,
    ],
    [
      '点「▶ 演示」：滑片从最大阻值处开始，慢慢减小，让电流从 0.15 A 走到 0.6 A。',
      `看两侧读数：标准表 I 与改装表 I′ 同时读，**δ = (I′ − I)/I × 100%**。`,
      `取 25/50/75/100% 满偏四点，**|δ| ≤ ${PASS_PCT}%** 判合格；滑片拧到 0 Ω 时电流约 ${RANGE06.Imax.toFixed(1)} A，表会打表烧掉。`,
    ],
  ],
  notes: [
    [
      '表头是**电流表**，必须**串联**接入被测支路；不能直接并在电源两端。',
      'Ig、Rg 是表头的固有参数，改装前后**不变**；变的只是「外面加的那个电阻」。',
      '改装电流表用**并联**（分流），改装电压表用**串联**（分压），别记反。',
    ],
    [
      'Rs 必须**远小于** Rg（0.6 A 档只有 0.167 Ω），所以要用粗而短的电阻丝绕制。',
      'Rs 偏大 → 分流变弱 → 表头电流偏大 → 读数**偏大**；偏小则相反。',
      '量程越大，Rs 越小（3 A 档 Rs ≈ 0.033 Ω），内阻也越小。',
    ],
    [
      'Rf 必须**远大于** Rg（3 V 档 2900 Ω），且要能承受大电压、功率足够。',
      'Rf 偏大 → 分压过多 → 表头电压偏小 → 读数**偏小**；偏小则相反。',
      '15 V 档 Rf = 15/1 mA − 100 Ω = **14.9 kΩ**，需要 15 V 电源才能校到满偏。',
    ],
    [
      '**先置最大阻值再合闸**：本台 0 Ω 时电流约 9.5 A，0.6 A 表一合闸就烧。',
      '校准要**同时读两只表**，读数才有可比性；不能先读一只、过一会再读另一只。',
      '差值不是误差：δ 要除以真值；|δ| ≤ 2.5% 合格，超过就是超差，回头查 Rs 实际值。',
    ],
  ],
  conclusion: [
    `表头 G：**Ig = 1.0 mA、Rg = ${RG} Ω、Ug = ${f3(UG)} V** —— 这是一切改装的起点，也是「量程墙」。`,
    `改装电流表：并 **Rs = Rg/(n−1)**；0.6 A 档 Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω，量程 ×600，内阻 ${RconvAmp(A_SET[0]).toFixed(3)} Ω（变小）。`,
    `改装电压表：串 **Rf = U/Ig − Rg**；3 V 档 Rf = ${RfFor(3)} Ω，量程 ×30，内阻 ${RconvVolt(3)} Ω（变大）。`,
    `校准：同一回路两只表同读，**δ = (读数 − 真值)/真值 × 100%**，|δ| ≤ ${PASS_PCT}% 合格；Rs 偏大 → 读数偏大，Rf 偏大 → 读数偏小。`,
  ],
  primaryIdle: ['▶ 演示：认识表头 G', '▶ 演示：改装电流表', '▶ 演示：改装电压表', '▶ 演示：校准与判合格'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：表头 Ig = 1.0 mA、Rg = ${RG} Ω（Ug = ${f3(UG)} V）；电流表台 E = ${f2(E_AMP)} V、滑变 ${RHEO_MAX} Ω（限流，一上一下）；0.6 A 档 Rs = ${RsFor(A_SET[0]).toFixed(4)} Ω、R内 = ${RconvAmp(A_SET[0]).toFixed(3)} Ω；3 V 档 Rf = ${RfFor(3)} Ω、RV = ${RconvVolt(3)} Ω。校准点取 25/50/75/100% 满偏，|δ| ≤ ${PASS_PCT}% 判合格。`
const FOOT_COMPACT = `Ig 1.0 mA、Rg ${RG} Ω；Rs 0.167 Ω（0.6 A 档）、Rf 2900 Ω（3 V 档）；δ = (读数−真值)/真值，|δ| ≤ ${PASS_PCT}% 合格。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十一章 电学实验 · 电表改装与校准'

const HINT_FULL = '「校准电流表」：点量程（0.6 A / 3 A）→ 合闸 → 拖滑片从最大阻值处慢慢减小，看两只表读数 → 点「记录一点」；至少 4 点（25/50/75/100% 满偏），点「一键五点」可自动取点。右上记录表出现 δ，|δ| ≤ 2.5% 判合格。「校准电压表」：滑变自动接成分压器（三端），两只电压表并联在红/黑轨之间，同样取点。想体验「超差」：把「Rs / Rf 实际值偏差」滑块拖到 ±10%，δ 会明显超出 2.5%。⚠ 滑片拧到 0 Ω 时电流约 9.5 A，会打表——这就是真实实验里必须先置最大阻值的原因。'
const HINT_COMPACT = '合闸 → 拖滑片（阻值往小）→ 记录一点；「一键五点」自动取 4 点；|δ| ≤ 2.5% 合格；偏差滑块拖到 ±10% 看超差'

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

/* ==================== Tab1 状态机 ==================== */
function stateOf(step, t, user) {
  const leverOn = step === 3
    ? (user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL3.CLOSE) / (TL3.CLOSE1 - TL3.CLOSE)))
    : 1
  const on = leverOn >= 0.999
  /* 指针：① 0→1；②③ 4.2 s 后转到满偏；④ 由真实回路算 */
  let dial = 0
  if (step === 0) dial = smooth((t - TL0.NEEDLE[0]) / (TL0.NEEDLE[1] - TL0.NEEDLE[0]))
  else if (step === 1 || step === 2) dial = smooth((t - TL1.DIAL) / 0.9)
  let r = 1
  if (step === 3) {
    r = user.r !== null ? clamp01(user.r)
      : t <= TL3.R0 ? 1 : t >= TL3.R1 ? 0.235 : 1 + (0.235 - 1) * smooth((t - TL3.R0) / (TL3.R1 - TL3.R0))
  }
  const rr = rrOfRatio(r)
  const c = step === 3 ? ampCircuit({ Ifs: A_SET[0], rr, closed: on }) : AMP0
  if (step === 3) dial = clamp01(c.frac)
  const pills = step === 0
    ? [['表头 = 小量程电流表', '#7DD3FC'], ['只能测 1 mA / 0.1 V', '#FFD54F'], ['改装 = 配帮手电阻', '#A5D6A7']]
    : step === 1
      ? [['并联分流 Rs', '#FFD54F'], ['I = Ig + Is', '#7DD3FC'], ['表头只走 1 mA', '#A5D6A7'], ['内阻 100 → 0.167 Ω', '#FF8A80']]
      : step === 2
        ? [['串联分压 Rf', '#FFD54F'], ['U = Ug + U_Rf', '#7DD3FC'], ['表头只分 0.1 V', '#A5D6A7'], ['内阻 100 → 3000 Ω', '#FFD54F']]
        : [['标准表 = 真值', '#A5D6A7'], ['δ = (读数−真值)/真值', '#FFD54F'], [`|δ| ≤ ${PASS_PCT}% 合格`, '#7DD3FC']]
  return {
    lever: leverOn, on, r, rr, c, dial, pills,
    flow: 0, clock: 0, hlIdx: -1,
    manual: user.sw !== null || user.r !== null,
  }
}

/* ==================== 组件 ==================== */
export default function MeterConversionScene() {
  const { compact, portrait } = useStageLayout()
  /* 竖持手机时整页被 rotate(90deg)（html.force-landscape），右下角「⤢ 全览」会压住面板内容，
     这时面板右侧要让出它的宽度。portrait 在旋转舞台下恒为 false，只能读 class。 */
  const [rotStage, setRotStage] = useState(false)
  useEffect(() => {
    const read = () => setRotStage(document.documentElement.classList.contains('force-landscape'))
    read()
    const t1 = setTimeout(read, 260)
    window.addEventListener('resize', read)
    window.addEventListener('orientationchange', read)
    return () => {
      clearTimeout(t1)
      window.removeEventListener('resize', read)
      window.removeEventListener('orientationchange', read)
    }
  }, [])
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, sw: null, r: null })
  /* Tab2 状态：两张 1:1 实物台（器材区拖动装配）+ 各自的量程 / 记录 */
  const T2 = useRef({
    bench: 'amp',
    inst: {
      amp: { batt: false, sw: false, rheo: false, std: false, gal: false, sh: false },
      volt: { acc: false, sw2: false, rheo2: false, stdv: false, gal2: false, rf: false },
    },
    closed: { amp: false, volt: false },
    ratio: { amp: 0.92, volt: 0.06 },
    idxA: 0,
    idxV: 0,
    epsA: 2,
    epsF: 2,
    rows: { amp: [], volt: [] },
    msg: '',
    drag: null,
    phase: 0,
  })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const dragRef = useRef(false)
  const dragInfo = useRef(null)
  const lastDrop = useRef(0)
  /* 偏差滑块的指针起点：用来区分「横着调值」和「竖着滚面板时手指扫到它」 */
  const epsPtr = useRef(null)
  /* 右栏最近一次滚动的时间：滚动把手势吃掉时，滑块报上来的值一律不认 */
  const lastScrollAt = useRef(0)
  const slotsKey = useRef('')
  const [dragUI, setDragUI] = useState(null)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick((x) => x + 1)

  /* ---------- Tab1 主循环 ---------- */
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
      if (ui.on) s.flow += dt * (18 + 60 * Math.min(6, ui.c.I || 0))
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
          drawScene(ctx, L, s.step, s.t, { ...ui, flow: s.flow, clock: s.clock }, {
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${Math.floor(s.t * 10)}`
      if (key !== lastKey.current) { lastKey.current = key; flushSync(bump) }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ---------- Tab2 主循环 ---------- */
  useEffect(() => {
    if (tab !== 2) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const loop = () => {
      const st = T2.current
      st.phase = (st.phase || 0) + 0.016
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        /* 虚框坐标（画布 CSS px）落到 dataset，供 QA 精确定位拖动落点 */
        const sk = `${st.bench}:${Math.round(w)}x${Math.round(h)}`
        if (slotsKey.current !== sk) {
          slotsKey.current = sk
          const out = {}
          for (const k of keysOf(st.bench)) {
            const sl = slotOf(st.bench, k)
            const p2 = cmToCanvas(w, h, sl.cx, sl.cy)
            out[k] = [Math.round(p2.x), Math.round(p2.y)]
          }
          canvas.dataset.slots = JSON.stringify(out)
        }
        const L = efLayout(w, h)
        ctx.save()
        ctx.setTransform(dpr * L.k, 0, 0, dpr * L.k, (dpr * w) / 2, (dpr * h) / 2)
        ctx.clearRect(-L.W / 2, -L.H / 2, L.W, L.H)
        try {
          drawBench(ctx, w, h, st)
        } catch (err) {
          ctx.fillStyle = '#C62828'
          ctx.font = '12px sans-serif'
          ctx.fillText(String(err && err.message ? err.message : err), -320, -200)
        }
        ctx.restore()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  /* ---------- Tab2：装配 / 合闸 / 滑片 / 记录（1:1 实物台） ---------- */
  function benchInfo(bench) {
    const st = T2.current
    const idx = bench === 'amp' ? st.idxA : st.idxV
    return { idx, Ifs: bench === 'amp' ? A_SET[idx] : V_SET[idx] }
  }

  function circuitFor(bench, o = {}) {
    const st = T2.current
    const { idx, Ifs } = benchInfo(bench)
    const ratio = o.ratio == null ? st.ratio[bench] : o.ratio
    const eps = o.eps == null ? (bench === 'amp' ? st.epsA : st.epsF) : o.eps
    const closed = o.closed == null ? st.closed[bench] : o.closed
    return {
      idx,
      Ifs,
      c: bench === 'amp'
        ? ampCircuit({ Ifs, rr: rrOfRatio(ratio), epsPct: eps, closed })
        : voltCircuit({ Ufs: Ifs, rr: rrOfRatio(ratio), epsPct: eps, closed }),
    }
  }

  function drawBench(ctx, W, H, st) {
    const { Ifs, c } = circuitFor(st.bench)
    drawT2(ctx, W, H, st, { c, Ifs, compact, phase: st.phase })
  }

  function pushMsg(t, kind = 'ok') {
    T2.current.msg = t
    ding(kind)
    bump()
  }

  function install(key) {
    const st = T2.current
    const bench = st.bench
    const k = keysOf(bench)
    const cntOf = () => k.filter((x) => st.inst[bench][x]).length
    if (st.inst[bench][key]) {
      st.inst[bench][key] = false
      st.closed[bench] = false
      st.msg = `已取下「${NAMES[key]}」　台面 ${cntOf()}/${k.length}`
      ding('warn')
      bump()
      return
    }
    st.inst[bench][key] = true
    const cnt = cntOf()
    st.msg = cnt === k.length
      ? `6 件齐了：合闸 → 拖滑片 → 记录${bench === 'amp' ? '电流表' : '电压表'}读数`
      : `已装上「${NAMES[key]}」　台面 ${cnt}/${k.length}`
    ding('ok')
    bump()
  }

  function setBench(b) {
    const st = T2.current
    if (st.bench === b) return
    st.bench = b
    st.msg = ''
    st.drag = null
    lastKey.current = ''
    bump()
  }

  function setRange(i) {
    const st = T2.current
    if (st.bench === 'amp') st.idxA = i
    else st.idxV = i
    st.rows[st.bench] = []
    st.msg = st.bench === 'amp'
      ? `量程换成 ${A_SET[i]} A：分流电阻 Rs = ${RsFor(A_SET[i]).toFixed(4)} Ω`
      : `量程换成 ${V_SET[i]} V：分压电阻 Rf = ${RfFor(V_SET[i])} Ω`
    bump()
  }

  function toggleClosed() {
    const st = T2.current
    const bench = st.bench
    const k = keysOf(bench)
    const cnt = k.filter((x) => st.inst[bench][x]).length
    if (cnt < k.length) { pushMsg('器材还没装齐：先把 6 件拖到台面上再合闸', 'no'); return }
    st.closed[bench] = !st.closed[bench]
    st.msg = st.closed[bench]
      ? '合闸：滑片从最大阻值处慢慢减小，看两只表读数'
      : '断开：指针回零（换接线前一定先断开）'
    ding()
    bump()
  }

  function recordPoint() {
    const st = T2.current
    const bench = st.bench
    if (!st.closed[bench]) { pushMsg('先合闸再记录', 'no'); return }
    const { c } = circuitFor(bench)
    if (c.over) { pushMsg('指针打表了（超量程）：先把滑片调回大阻值端', 'no'); return }
    const std = bench === 'amp' ? c.I : c.U
    st.rows[bench] = [...st.rows[bench], { std, read: c.read, err: c.errPct }].slice(-12)
    st.msg = `记下第 ${st.rows[bench].length} 点：标准 ${bench === 'amp' ? `${std.toFixed(3)} A` : `${std.toFixed(3)} V`}`
    ding('ok')
    bump()
  }

  function autoFive() {
    const st = T2.current
    const bench = st.bench
    const k = keysOf(bench)
    if (k.filter((x) => st.inst[bench][x]).length < k.length) { pushMsg('先把 6 件器材装到台面上', 'no'); return }
    st.closed[bench] = true
    const { idx } = benchInfo(bench)
    const Ifs = bench === 'amp' ? A_SET[idx] : V_SET[idx]
    const pts = bench === 'amp' ? ampPoints(A_SET[idx]) : voltPoints(V_SET[idx])
    st.ratio[bench] = Math.max(0, Math.min(1, pts[pts.length - 1].rr / RHEO_MAX))
    st.rows[bench] = pts.map((p) => {
      const c = bench === 'amp'
        ? ampCircuit({ Ifs, rr: p.rr, epsPct: st.epsA, closed: true })
        : voltCircuit({ Ufs: Ifs, rr: p.rr, epsPct: st.epsF, closed: true })
      return { std: bench === 'amp' ? c.I : c.U, read: c.read, err: c.errPct }
    })
    st.msg = `自动取 ${pts.length} 点（满偏的 ${bench === 'amp' ? '25/50/75/100' : '20/40/60/80/100'}%），滑片停在最后一点`
    ding('ok')
    bump()
  }

  function clearRows() {
    const st = T2.current
    st.rows[st.bench] = []
    st.msg = '记录已清空'
    bump()
  }

  function setEps(v) {
    const st = T2.current
    if (st.bench === 'amp') st.epsA = v
    else st.epsF = v
    bump()
  }

  /* ---------- Tab2：台面上的直接操作（开关本体 / 滑片） ---------- */
  const applySlider = (px) => {
    const canvas = canvasRef.current
    const st = T2.current
    if (!canvas) return
    const pt = cmOfCanvas(canvas.clientWidth, canvas.clientHeight, px, 0)
    const rk = st.bench === 'amp' ? 'rheo' : 'rheo2'
    const s = slotOf(st.bench, rk)
    const x0 = s.cx - s.w / 2 + s.w * 0.115
    const x1 = s.cx - s.w / 2 + s.w * 0.885
    st.ratio[st.bench] = Math.max(0, Math.min(1, (pt.x - x0) / (x1 - x0)))
    st.msg = ''
    bump()
  }

  const onBenchDown = useCallback((e) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const st = T2.current
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const pt = cmOfCanvas(pos.w, pos.h, pos.x, pos.y)
    const k = keysOf(st.bench)
    if (k.filter((x) => st.inst[st.bench][x]).length < k.length) return
    const swKey = st.bench === 'amp' ? 'sw' : 'sw2'
    const ss = slotOf(st.bench, swKey)
    if (Math.abs(pt.x - ss.cx) <= ss.w / 2 + 1 && Math.abs(pt.y - ss.cy) <= ss.h / 2 + 1.2) {
      toggleClosed()
      return
    }
    const rk = st.bench === 'amp' ? 'rheo' : 'rheo2'
    const rs = slotOf(st.bench, rk)
    const onRheo = Math.abs(pt.x - rs.cx) <= rs.w / 2 && pt.y <= rs.cy + rs.h / 2 && pt.y >= rs.cy - rs.h / 2 - 2
    if (onRheo) {
      if (e.preventDefault) e.preventDefault()
      try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
      dragRef.current = 'slider'
      applySlider(pos.x)
    }
  }, [])

  const onBenchMove = useCallback((e) => {
    if (dragRef.current !== 'slider') return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w) return
    applySlider(pos.x)
  }, [])

  const onBenchUp = useCallback(() => {
    if (dragRef.current === 'slider') dragRef.current = false
  }, [])

  /* ---------- Tab2：器材区 → 台面 的拖动装配 ---------- */
  function canvasCM(clientX, clientY) {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return null
    if (clientX < rect.left - 8 || clientX > rect.right + 8 || clientY < rect.top - 8 || clientY > rect.bottom + 8) return null
    return cmOfCanvas(rect.width, rect.height, clientX - rect.left, clientY - rect.top)
  }

  function slotAt(pt, key) {
    const st = T2.current
    if (!pt) return null
    const s = slotOf(st.bench, key)
    return Math.abs(pt.x - s.cx) <= s.w / 2 + 2.4 && Math.abs(pt.y - s.cy) <= s.h / 2 + 2.4 ? key : null
  }

  function startDrag(key, e) {
    const st = T2.current
    if (tab !== 2 || st.inst[st.bench][key]) return
    dragInfo.current = { key, x0: e.clientX, y0: e.clientY, moved: false }
    st.drag = { key }
    setDragUI({ key, x: e.clientX, y: e.clientY, over: null })
  }

  useEffect(() => {
    const onMove = (ev) => {
      const d = dragInfo.current
      if (!d) return
      if (Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) > 6) d.moved = true
      const over = slotAt(canvasCM(ev.clientX, ev.clientY), d.key)
      if (over) d.over = over
      else d.over = null
      setDragUI({ key: d.key, x: ev.clientX, y: ev.clientY, over })
      if (d.moved && ev.cancelable) ev.preventDefault()
    }
    const onUp = (ev) => {
      const d = dragInfo.current
      if (!d) return
      dragInfo.current = null
      T2.current.drag = null
      setDragUI(null)
      const over = slotAt(canvasCM(ev.clientX, ev.clientY), d.key)
      if (!d.moved || over === d.key) {
        /* 只有「真的落下就位」才屏蔽随后的 click，落错时点一下仍能立刻装 */
        lastDrop.current = performance.now()
        install(d.key)
      } else pushMsg(`「${NAMES[d.key]}」要落在台面同名的虚框里 —— 看虚框在哪儿再拖一次`, 'warn')
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', onUp)
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
      window.removeEventListener('pointercancel', onUp)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /* ---------- 公共 ---------- */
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
    if (S.current.tab === 2) {
      T2.current = {
        bench: 'amp',
        inst: {
          amp: { batt: false, sw: false, rheo: false, std: false, gal: false, sh: false },
          volt: { acc: false, sw2: false, rheo2: false, stdv: false, gal2: false, rf: false },
        },
        closed: { amp: false, volt: false },
        ratio: { amp: 0.92, volt: 0.06 },
        idxA: 0,
        idxV: 0,
        epsA: 2,
        epsF: 2,
        rows: { amp: [], volt: [] },
        msg: '',
        drag: null,
        phase: 0,
      }
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const done = s.run && s.t >= DUR[step]
  const running = s.run && !done
  const ui = stateOf(step, s.t, s)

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
    if (cur.step !== 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    const G = ecGeom(L)
    const LG = calGeom(G)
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
    dragRef.current = 'tab1'
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
    lastKey.current = ''
    bump()
  }, [])

  const onCanvasMove = useCallback((e) => {
    if (dragRef.current !== 'tab1') return
    if (S.current.tab !== 1) return
    const canvas = canvasRef.current
    if (!canvas) return
    const pos = canvasLocal(canvas, e.clientX, e.clientY)
    if (!pos.w || !pos.h) return
    const cur = S.current
    if (cur.step !== 3) return
    const L = ecLayout(pos.w, pos.h)
    const dx = (pos.x - pos.w / 2) / L.k
    const G = ecGeom(L)
    const LG = calGeom(G)
    cur.r = clamp01((dx - LG.bxL) / (LG.bxR - LG.bxL))
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    if (dragRef.current === 'tab1') dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  /* 侧栏 live 卡 */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['满偏电流 Ig', '1.0 mA', '#7DD3FC', 'Ig'],
      ['表头内阻 Rg', `${RG} Ω`, '#A5D6A7', 'Rg'],
      ['满偏电压 Ug', `${f3(UG)} V`, '#FFD54F', 'Ug'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['分流电阻 Rs', `${RsFor(A_SET[0]).toFixed(4)} Ω`, '#FFD54F', 'Rs'],
      ['量程倍数 n', `${(A_SET[0] / IG).toFixed(0)}`, '#7DD3FC', 'n'],
      ['改装后内阻', `${RconvAmp(A_SET[0]).toFixed(3)} Ω`, '#A5D6A7', 'R内'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['分压电阻 Rf', `${RfFor(3)} Ω`, '#FFD54F', 'Rf'],
      ['量程倍数 n', `${(3 / UG).toFixed(0)}`, '#7DD3FC', 'n'],
      ['改装后内阻', `${RconvVolt(3)} Ω`, '#A5D6A7', 'RV'],
    ]
  } else {
    liveItems = [
      ['标准表（真值）', ui.on ? `${f3(ui.c.I)} A` : '—', ui.on ? '#2E7D32' : '#78909C', '标准'],
      ['改装表读数', ui.on ? `${f3(ui.c.read)} A` : '—', ui.on ? '#1565C0' : '#78909C', '改装'],
      ['偏差 δ', ui.on ? `${ui.c.errPct >= 0 ? '+' : ''}${ui.c.errPct.toFixed(2)}%` : '—', Math.abs(ui.c.errPct) <= PASS_PCT ? '#2E7D32' : '#C62828', 'δ'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL

  if (tab === 2) {
    const st = T2.current
    const bench = st.bench
    const keys = keysOf(bench)
    const inst = st.inst[bench]
    const cnt = keys.filter((x) => inst[x]).length
    const full = cnt === keys.length
    const { c: c2, idx } = circuitFor(bench)
    const rows = st.rows[bench]
    const closed = st.closed[bench]
    const unit = bench === 'amp' ? 'A' : 'V'
    const stdVal = bench === 'amp' ? c2.I : c2.U
    const fv = (v) => (bench === 'amp' ? `${v.toFixed(3)} A` : `${v.toFixed(3)} V`)
    const judge = rows.length ? (rows.every((r) => Math.abs(r.err) <= PASS_PCT) ? '合格' : '超差') : '未校准'
    const epsNow = bench === 'amp' ? st.epsA : st.epsF
    const dCol = !closed ? '#78909C' : Math.abs(c2.errPct) <= PASS_PCT ? '#2E7D32' : '#C62828'
    const statusStr = [
      bench === 'amp' ? '电流表' : '电压表',
      idx === 0 ? '小档' : '大档',
      `台面 ${cnt}/${keys.length}`,
      closed ? '合闸' : '断路',
      closed ? `标准 ${fv(stdVal)}` : '标准 —',
      closed ? `改装 ${fv(c2.read)}` : '改装 —',
      closed ? `偏差 ${c2.errPct >= 0 ? '+' : ''}${c2.errPct.toFixed(2)}%` : '偏差 —',
      judge,
      `${rows.length} 点`,
    ].join(' ')
    const maxE = Math.max(1, ...rows.map((r) => Math.abs(r.err)))
    return (
      <SceneShell title="电表改装与校准" tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        {dragUI && (
          <div
            style={{
              position: 'fixed',
              left: Math.round(dragUI.x + 14),
              top: Math.round(dragUI.y + 12),
              zIndex: 999,
              pointerEvents: 'none',
              background: dragUI.over ? 'rgba(46,125,50,0.96)' : 'rgba(21,101,192,0.96)',
              color: '#fff',
              borderRadius: 9,
              padding: '5px 10px',
              fontSize: 11.6,
              fontWeight: 800,
              whiteSpace: 'nowrap',
              boxShadow: '0 6px 16px rgba(0,0,0,0.3)',
            }}
          >
            {NAMES[dragUI.key]}{dragUI.over ? '　松手就位 ✓' : '　拖到台面虚框'}
          </div>
        )}
        <div style={styles.workspace}>
          <div style={styles.canvasWrap}>
            <canvas
              ref={canvasRef}
              data-role="diy-canvas"
              style={styles.canvasAbs}
              onPointerDown={onBenchDown}
              onPointerMove={onBenchMove}
              onPointerUp={onBenchUp}
              onPointerCancel={onBenchUp}
              data-bench={bench}
              data-inst={cnt}
              data-closed={closed ? 1 : 0}
              data-rows={rows.length}
            />
            <span data-role="mc-status" style={styles.srOnly}>{statusStr}</span>
            {compact && <div style={styles.hintStrip}>{HINT_COMPACT}</div>}
          </div>
          <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? styles.sideCompact : null) }}>
            <div
              style={{ ...styles.sideScroll, ...(compact ? styles.sideScrollCompact : null), ...(rotStage ? styles.sideScrollStack : null) }}
              onScroll={() => { lastScrollAt.current = performance.now() }}
            >
              <div style={styles.panelHead}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ ...styles.panelTitle, fontSize: compact ? 14.5 : 16.4, whiteSpace: 'nowrap' }}>🔧 自己动手 · 1:1 校准台</div>
                  <div style={{ ...styles.panelSub, fontSize: compact ? 9.6 : 11.4, whiteSpace: compact ? 'nowrap' : 'normal' }}>{RIGHT_TIP}</div>
                </div>
                {!compact && <span style={styles.badge}>电学 · 电表改装</span>}
              </div>

              <div style={styles.benchRow}>
                <button type="button" data-bench-btn="amp" style={bench === 'amp' ? styles.benchOn : styles.benchBtn} onClick={() => setBench('amp')}>电流表台</button>
                <button type="button" data-bench-btn="volt" style={bench === 'volt' ? styles.benchOn : styles.benchBtn} onClick={() => setBench('volt')}>电压表台</button>
                <span style={{ marginLeft: 'auto', fontSize: 10.6, color: full ? (closed ? '#C62828' : '#2E7D32') : '#78909C', fontWeight: 800 }}>
                  {full ? (closed ? '● 通电中' : '已装齐') : `还差 ${keys.length - cnt} 件`}
                </span>
              </div>

              <div style={styles.subTitle}>器材区　{cnt}/{keys.length}　（按住拖进虚框；点已装的件可取下）</div>
              {keys.map((k, i) => (
                <button
                  key={k}
                  type="button"
                  data-install={k}
                  style={{
                    ...styles.palItem,
                    ...(compact ? styles.palItemCompact : null),
                    ...(inst[k] ? styles.palOn : null),
                    /* pan-y：手指竖着划照样能把右栏滚下去（手机横屏 316px 高装不下全部控件）；
                       横向拖到台面装配不受影响，竖滑时浏览器接管滚动、pointercancel 自动取消拖拽 */
                    touchAction: 'pan-y',
                    userSelect: 'none',
                    cursor: inst[k] ? 'pointer' : 'grab',
                    opacity: dragUI && dragUI.key === k ? 0.45 : 1,
                  }}
                  onPointerDown={(e) => startDrag(k, e)}
                  onClick={() => {
                    /* 真拖拽在 pointerup 里已经装好；这里只补「纯点击」（含自动化脚本的 .click()） */
                    if (performance.now() - lastDrop.current < 350) return
                    install(k)
                  }}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <span style={styles.palNo}>{inst[k] ? '✓' : i + 1}</span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', minWidth: 0, flex: 1 }}>
                    <b style={{ fontSize: compact ? 11.4 : 12.4, color: inst[k] ? '#1B5E20' : '#37474F', whiteSpace: 'nowrap' }}>{NAMES[k]}</b>
                    <span style={{ fontSize: compact ? 9.4 : 10.4, color: '#78909C', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%' }}>{DESC[k]}</span>
                  </span>
                  {!compact && (
                    <span style={{ fontSize: 10.6, color: inst[k] ? '#2E7D32' : '#607D8B', whiteSpace: 'nowrap' }}>
                      {inst[k] ? '已装' : '⠿ 拖'}
                    </span>
                  )}
                </button>
              ))}

              <div style={styles.subTitle}>量程 · 开关</div>
              <div style={styles.ctrlRow}>
                {(bench === 'amp' ? A_SET : V_SET).map((v, i) => (
                  <button key={v} type="button" data-range={i} style={{ ...styles.miniBtn, ...(idx === i ? styles.miniOn : null) }} onClick={() => setRange(i)}>
                    {`${v} ${unit}`}
                  </button>
                ))}
                <button type="button" data-act="switch" style={{ ...styles.miniBtn, ...styles.miniGo }} onClick={toggleClosed}>
                  {closed ? '断开开关' : '合闸'}
                </button>
              </div>

              <div style={styles.ctrlRow}>
                <button type="button" data-act="record" style={{ ...styles.miniBtn, ...styles.miniGo }} onClick={recordPoint}>记录一点</button>
                <button type="button" data-act="auto" style={styles.miniBtn} onClick={autoFive}>一键五点</button>
                <button type="button" data-act="clear" style={styles.miniBtn} onClick={clearRows}>清空</button>
              </div>

              <div style={styles.epsRow}>
                <span style={{ whiteSpace: 'nowrap' }}>{bench === 'amp' ? 'Rs 偏差' : 'Rf 偏差'}</span>
                <input
                  data-act="eps"
                  type="range"
                  min={-12}
                  max={12}
                  step={1}
                  value={epsNow}
                  onPointerDown={(e) => { epsPtr.current = { x: e.clientX, y: e.clientY } }}
                  onPointerMove={(e) => {
                    const d = epsPtr.current
                    if (!d) return
                    d.dy = Math.abs(e.clientY - d.y)
                    d.dx = Math.abs(e.clientX - d.x)
                  }}
                  onChange={(e) => {
                    const d = epsPtr.current
                    /* 只认「沿着滑槽拖」：桌面/横屏是横向，强制横屏（整页旋转 90°）是设备纵向。
                       竖着滚右栏时手指按在滑块上、或扫过滑块，值都不准动 */
                    const rot = document.documentElement.classList.contains('force-landscape')
                    const along = d ? (rot ? (d.dy || 0) : (d.dx || 0)) : 0
                    const cross = d ? (rot ? (d.dx || 0) : (d.dy || 0)) : 0
                    if (!d || along < 6 || along <= cross) return
                    /* 右栏刚在滚（滚动抢走了手势），滑块报上来的值也是误触 */
                    if (performance.now() - lastScrollAt.current < 420) return
                    setEps(Number(e.target.value))
                  }}
                  onPointerUp={() => { epsPtr.current = null }}
                  /* pan-y：竖着划滚面板时不要顺手把这个偏差值改掉 */
                  style={{ flex: 1, minWidth: 60, touchAction: 'pan-y' }}
                />
                <b style={{ color: '#5C6BC0', whiteSpace: 'nowrap' }}>{epsNow > 0 ? '+' : ''}{epsNow}%</b>
              </div>

              <div data-role="live" style={styles.readout}>
                <div><span>标准表　</span><b style={{ color: '#2E7D32' }}>{closed ? fv(stdVal) : '—'}</b></div>
                <div><span>改装表　</span><b style={{ color: '#B3261E' }}>{closed ? fv(c2.read) : '—'}</b></div>
                <div><span>δ　</span><b style={{ color: dCol }}>{closed ? `${c2.errPct >= 0 ? '+' : ''}${c2.errPct.toFixed(2)}%` : '—'}</b></div>
              </div>

              <div style={styles.recWrap}>
                <table style={styles.recTable}>
                  <thead>
                    <tr>
                      <th style={styles.th}>#</th>
                      <th style={styles.th}>标准</th>
                      <th style={styles.th}>改装</th>
                      <th style={styles.th}>δ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td style={styles.td} colSpan={4}>还没有记录：合闸后拖滑片取 4 点以上</td></tr>
                    )}
                    {rows.map((r, i) => (
                      <tr key={i}>
                        <td style={styles.td}>{i + 1}</td>
                        <td style={styles.td}>{fv(r.std)}</td>
                        <td style={styles.td}>{fv(r.read)}</td>
                        <td style={{ ...styles.td, color: Math.abs(r.err) <= PASS_PCT ? '#2E7D32' : '#C62828', fontWeight: 900 }}>
                          {r.err >= 0 ? '+' : ''}{r.err.toFixed(2)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {rows.length > 0 && (
                <svg width="100%" height="58" viewBox="0 0 240 58" style={{ display: 'block', marginTop: 4 }}>
                  <line x1="8" y1="29" x2="232" y2="29" stroke="#B0BEC5" strokeWidth="1" />
                  <rect x="8" y={29 - (PASS_PCT / Math.max(5, maxE)) * 25} width="224" height={2 * (PASS_PCT / Math.max(5, maxE)) * 25} fill="rgba(46,125,50,0.10)" />
                  {rows.map((r, i) => {
                    const x = 16 + (i * 208) / Math.max(1, rows.length - 1)
                    const y = 29 - (Math.max(-5, Math.min(5, r.err)) / Math.max(5, maxE)) * 25
                    return <circle key={i} cx={x} cy={y} r="3" fill={Math.abs(r.err) <= PASS_PCT ? '#2E7D32' : '#C62828'} />
                  })}
                  <text x="8" y="12" fontSize="9" fill="#78909C">δ / %</text>
                  <text x="232" y="52" fontSize="9" fill="#78909C" textAnchor="end">绿带 = ±2.5%</text>
                </svg>
              )}

              <div style={styles.msgLine}>{st.msg || (full
                ? (closed ? '通电中：拖滑片改变读数，取 4 点以上再「记录一点」' : '器材齐了：先合闸，再把滑片从最大阻值处慢慢减小')
                : '按住右边器材，拖到台面同名虚框里松手 —— 落下就摆好，不用等')}</div>

              {!compact && (
                <>
                  <Section title="这台在做什么" color="#1565C0">
                    <div style={{ fontSize: 12.4, lineHeight: 1.6, color: '#37474F' }}>
                      {bench === 'amp'
                        ? '表头 G（1 mA / 100 Ω）并联分流电阻 Rs，改出 0.6 A 量程的电流表；它和标准电流表串在同一回路里，滑变限流，逐点比读数。'
                        : '表头 G 串联分压电阻 Rf（本档 2900 Ω），改出 3 V 量程的电压表；滑变接成分压器，两只电压表并联在 A—滑片之间，逐点比读数。'}
                    </div>
                  </Section>
                  <Section title="怎么做" color="#2E7D32">
                    <ol style={styles.ol}>
                      <li><RichText text="把右边 **6 件器材**按住拖到台面同名虚框里（也可点一下装）。" /></li>
                      <li><RichText text="选量程 → 装好分流电阻 / 电阻箱 → **合闸前滑片置最大阻值**。" /></li>
                      <li><RichText text="拖滑片取 4 点以上（**25/50/75/100% 满偏**），每点点「记录一点」。" /></li>
                      <li><RichText text="看 δ：**|δ| ≤ 2.5%** 判合格；想造超差，把 Rs / Rf 偏差滑到 ±10%。" /></li>
                    </ol>
                  </Section>
                  <Section title="误差怎么读" color="#C62828">
                    <ul style={styles.ul}>
                      <li><RichText text="Rs 偏大 → 分流变弱 → 表头电流偏大 → 读数**偏大**。" /></li>
                      <li><RichText text="Rf 偏大 → 分压过多 → 表头电压偏小 → 读数**偏小**。" /></li>
                      <li><RichText text="δ 的分母是**真值**（标准表读数），不是改装表读数。" /></li>
                    </ul>
                  </Section>
                  <Section title="本台边界（实话）" color="#6A1B9A">
                    <div style={{ fontSize: 12, lineHeight: 1.6, color: '#455A64' }}>
                      电流表台 3 V：0.6 A 档可校 0.148 ~ 9.47 A，滑片拧到 0 Ω 会打表；电压表台 6 V：3 V 档能校到满偏，<b>15 V 档需 15 V 电源，本台不提供</b>。
                    </div>
                  </Section>
                  <div style={{ ...styles.footNote, marginTop: 8 }}>{HINT_FULL}</div>
                </>
              )}
            </div>
          </aside>
        </div>
      </SceneShell>
    )
  }

  return (
    <SceneShell title="电表改装与校准" tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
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
              data-t={s.t.toFixed(2)}
              data-done={done ? '1' : '0'}
              data-run={s.run ? '1' : '0'}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '电表改装与校准' : '⚡ 电表改装与校准'}</div>
                {!compact && <div style={styles.panelSub}>{RIGHT_TIP}</div>}
              </div>
              {!compact && <span style={styles.badge}>电学 · 电表改装</span>}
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
              {liveItems.map(([k2, v, color, short]) => (
                <div key={k2} style={styles.liveItem}>
                  <span style={compact ? { whiteSpace: 'nowrap', fontSize: 10.8 } : null}>{compact && short ? short : k2}</span>
                  <b style={{ color, fontWeight: 800, fontSize: compact ? 10.2 : 13.2, whiteSpace: 'normal', lineHeight: 1.35, wordBreak: 'break-word' }}>{v}</b>
                </div>
              ))}
            </div>
            {ui.manual && (
              <div style={styles.manualHint}>手动模式：已点击开关 / 拖动滑片（点「▶ 演示」或切换步骤恢复自动）</div>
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
            {compact && <div style={{ ...styles.footNote, fontSize: 9.5 }}>{footNote}</div>}
          </div>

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
  demoPane: { flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', position: 'relative' },
  demoPaneStack: { flex: '0 0 56%' },
  canvasWrap: { flex: 1, minHeight: 0, position: 'relative', display: 'flex' },
  canvasAbs: { width: '100%', height: '100%', display: 'block', touchAction: 'none' },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' },
  hintStrip: { position: 'absolute', left: 8, top: 2, right: 8, padding: '2px 8px', borderRadius: 7, background: 'rgba(255,255,255,0.94)', border: '1px solid #DCE6DF', fontSize: 9.6, lineHeight: 1.3, color: '#4B6270', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
  side: { width: 372, flex: '0 0 372px', borderLeft: '1px solid #E3EBE6', background: '#FFFFFF', display: 'flex', flexDirection: 'column', minHeight: 0 },
  side2: { width: 340, flex: '0 0 340px', borderLeft: '1px solid #E3EBE6', background: '#FFFFFF', display: 'flex', flexDirection: 'column', minHeight: 0 },
  sideCompact: { width: 330, flex: '0 0 330px' },
  sideStack: { width: '100%', flex: '1 1 auto', borderLeft: 'none', borderTop: '1px solid #E3EBE6' },
  sideScroll: { flex: 1, minHeight: 0, overflowY: 'auto', overflowX: 'hidden', padding: '10px 12px 6px' },
  /* 手机横屏：右下角浮着「↗ 全览」，最后一条提示要能滚到它上面 */
  sideScrollCompact: { paddingBottom: 46 },
  /* 竖持手机：面板在下半屏，「全览」还压在同一角落，右侧再让出它的宽度 */
  sideScrollStack: { paddingRight: 78 },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 8 },
  panelTitle: { fontSize: 16.5, fontWeight: 900, color: '#1B2A33', lineHeight: 1.25 },
  panelSub: { fontSize: 11, color: '#7A8B95', marginTop: 3 },
  badge: { fontSize: 10.5, fontWeight: 800, color: '#1565C0', background: '#E8F1FB', borderRadius: 8, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 },
  stepBtn: { fontSize: 12, fontWeight: 800, color: '#4B6270', background: '#F1F5F8', border: '1px solid #E0E8EE', borderRadius: 8, padding: '5px 9px', cursor: 'pointer' },
  stepOn: { fontSize: 12, fontWeight: 900, color: '#FFFFFF', background: '#1565C0', border: '1px solid #1565C0', borderRadius: 8, padding: '5px 9px', cursor: 'pointer' },
  railRow: { display: 'flex', gap: 4, padding: '4px 6px', overflowX: 'auto', borderBottom: '1px solid #E3EBE6', background: '#FFFFFF' },
  railBtn: { fontSize: 10.5, fontWeight: 800, color: '#4B6270', background: '#F1F5F8', border: '1px solid #E0E8EE', borderRadius: 7, padding: '4px 7px', whiteSpace: 'nowrap', cursor: 'pointer' },
  railOn: { color: '#FFFFFF', background: '#1565C0', border: '1px solid #1565C0' },
  railGo: { color: '#FFFFFF', background: '#F57C00', border: '1px solid #F57C00', marginLeft: 'auto' },
  busy: { opacity: 0.6, cursor: 'progress' },
  liveCard: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, padding: '8px 9px', background: '#F7FAFC', border: '1px solid #E3EBF2', borderRadius: 10, marginBottom: 8 },
  liveCardCompact: { gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', padding: '5px 7px', gap: 4 },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10.5, color: '#6B7A83', fontWeight: 700, minWidth: 0 },
  manualHint: { fontSize: 10.5, color: '#B26A00', background: '#FFF6E5', border: '1px solid #FFE0B2', borderRadius: 8, padding: '5px 8px', marginBottom: 8 },
  benchRow: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 8 },
  benchBtn: { fontSize: 12, fontWeight: 800, color: '#4B6270', background: '#F1F5F8', border: '1px solid #E0E8EE', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap' },
  benchOn: { fontSize: 12, fontWeight: 900, color: '#FFFFFF', background: '#1565C0', border: '1px solid #1565C0', borderRadius: 8, padding: '5px 10px', cursor: 'pointer', whiteSpace: 'nowrap' },
  subTitle: { fontSize: 10.8, fontWeight: 800, color: '#78909C', margin: '4px 0 5px' },
  palItem: { display: 'flex', alignItems: 'center', gap: 8, width: '100%', textAlign: 'left', background: '#FFFFFF', border: '1px solid #E2EAF0', borderRadius: 9, padding: '6px 8px', marginBottom: 5, cursor: 'grab' },
  palOn: { background: '#F1F8F2', border: '1px solid #A5D6A7' },
  palItemCompact: { padding: '4px 6px', marginBottom: 4, gap: 6, borderRadius: 7 },
  palNo: { width: 18, height: 18, flex: '0 0 18px', borderRadius: 9, background: '#EEF3F7', color: '#54707E', fontSize: 10.5, fontWeight: 900, display: 'flex', alignItems: 'center', justifyContent: 'center' },
  ctrlRow: { display: 'flex', gap: 5, flexWrap: 'wrap', marginBottom: 6 },
  miniBtn: { fontSize: 11.6, fontWeight: 800, color: '#37474F', background: '#F5F8FA', border: '1px solid #DCE6EC', borderRadius: 8, padding: '5px 9px', cursor: 'pointer', whiteSpace: 'nowrap' },
  miniOn: { color: '#FFFFFF', background: '#37474F', border: '1px solid #263238' },
  miniGo: { color: '#FFFFFF', background: '#2E7D32', border: '1px solid #2E7D32' },
  epsRow: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 10.8, color: '#546E7A', fontWeight: 700, margin: '2px 0 7px' },
  readout: { display: 'flex', flexDirection: 'column', gap: 2, background: '#F7FAFC', border: '1px solid #E3EBF2', borderRadius: 9, padding: '6px 9px', fontSize: 11.6, color: '#6B7A83', fontWeight: 700, marginBottom: 7 },
  recWrap: { border: '1px solid #E3EBF2', borderRadius: 9, overflow: 'hidden', marginBottom: 4 },
  recTable: { width: '100%', borderCollapse: 'collapse', fontSize: 11 },
  th: { background: '#F4F8FB', color: '#607D8B', fontWeight: 800, fontSize: 10.6, padding: '4px 5px', textAlign: 'left', borderBottom: '1px solid #E3EBF2' },
  td: { padding: '3px 5px', color: '#37474F', borderBottom: '1px solid #F0F4F7' },
  msgLine: { fontSize: 11.2, lineHeight: 1.5, color: '#B26A00', background: '#FFF8EC', border: '1px solid #FFE3B8', borderRadius: 8, padding: '5px 8px', marginTop: 6 },
  section: { marginBottom: 10 },
  sectionTitle: { display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 900, marginBottom: 4 },
  sectionBar: { width: 3, height: 13, borderRadius: 2 },
  sectionBody: { fontSize: 12.4, lineHeight: 1.62, color: '#37474F' },
  ol: { margin: 0, paddingLeft: 18 },
  ul: { margin: 0, paddingLeft: 16 },
  sideFooter: { padding: '8px 12px 10px', borderTop: '1px solid #E3EBE6', background: '#FFFFFF' },
  primary: { width: '100%', fontSize: 13.5, fontWeight: 900, color: '#FFFFFF', background: 'linear-gradient(180deg,#FB8C00,#F57C00)', border: 'none', borderRadius: 10, padding: '10px 12px', cursor: 'pointer' },
  footNote: { fontSize: 10, color: '#8A9BA5', lineHeight: 1.5, marginTop: 6 },
}