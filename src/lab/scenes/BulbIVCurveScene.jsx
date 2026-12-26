import { useRef, useEffect, useState, useCallback } from 'react'
import { flushSync } from 'react-dom'
import SceneShell from '../ui/SceneShell'
import { useStageLayout } from '../utils/stageLayout'
import RichText from '../ui/RichText'
import { canvasLocal } from '../utils/pointerPos'
import { ecLayout, ecGeom, divGeom, drawScene } from './bulbIVCurveRig.js'
import BulbIVCurveTab2, { defaultTab2State } from './BulbIVCurveTab2.jsx'
import {
  BULB, E, RHEO_MAX, A_FS, V_FS, R_A, R_V, COLD_R, RATED, DIV_MAX, LIMIT_MIN, POINTS, FIXED_R,
  solveDivider, ratioForU,
} from './bulbIVCurveModel.js'

/**
 * BulbIVCurveScene — 测绘小灯泡伏安特性曲线（高中 · 选修 3-1）
 *
 * Tab1 📊 实验演示（暗场四步，两栏：左演示区 + 右六栏 RichText）
 *   ① 认器材与分压接法：6 件依次点亮；滑变是**三端**（下左 A + 下右 B 接电源、上柱 D 取输出）；
 *      电流表外接（串在灯支路），电压表只并在灯两端
 *   ② 为什么必须分压：滑片从 A 端推到 B 端，灯压 0.00 → 2.92 V 连续；限流接法最低只到 0.203 V
 *   ③ 逐点记录与描点：8 个点（0.20 → 2.30 V）逐点落账 + 逐点描上坐标纸
 *   ④ 曲线与结论：I–U 曲线向下弯 + 8 Ω 定值电阻直线对照 + R–U 派生小图 → R 随温度变大
 *
 * Tab2 🔧 自己动手：分压接法（滑变三端：A、B 接电源，上柱 D 取输出）1:1 实拍器材台（BulbIVCurveTab2）
 *     与 Tab1 同一套口径（solveDivider），滑片自 A 端 0.00 V 推到 B 端 2.93 V
 */

const f2 = (v) => v.toFixed(2)
const f3 = (v) => v.toFixed(3)
const clamp01 = (v) => Math.max(0, Math.min(1, v))
const smooth = (x) => { const c = clamp01(x); return c * c * (3 - 2 * c) }

/* ==================== 时间轴 ==================== */
const DUR = [10.5, 11.5, 12.0, 11.0]
const TL0 = { P: [0.5, 1.7, 2.9, 4.1, 5.3, 6.5] }
const TL1 = { CLOSE: 0.8, CLOSE1: 1.15, R0: 1.6, R1: 8.8 }
const TL2 = { START: 0.7, STEP: 1.15, MOVE: 0.55 }
const TL3 = { CUR0: 0.9, CUR1: 3.4, LINE0: 3.6, LINE1: 5.2, RU0: 5.4, RU1: 7.6 }
const TL = { ...TL1, ...TL2, ...TL3 }

/** 分压推到额定 2.50 V 的滑片比（0.9504） */
const R_RATED = ratioForU(BULB.Ur)

const TOP_TITLE = [
  '① 认器材与接法：滑变为什么接「三端」',
  '② 为什么必须分压：灯压从 0.00 V 起才调得动',
  '③ 逐点记录：8 个点一个一个描上坐标纸',
  '④ 曲线与结论：越走越平 ⇒ 灯丝电阻越来越大',
]
const STEPS = [{ short: '① 认器材' }, { short: '② 为什么分压' }, { short: '③ 记录描点' }, { short: '④ 曲线结论' }]

const CHIPS = [
  [`电源 ${f2(E)} V`, `滑变 ${RHEO_MAX} Ω 2 A`, `灯 ${BULB.Ur} V ${BULB.Ir} A`, `A 表 ${A_FS} A`, `V 表 ${V_FS} V`],
  [`分压可到 0.00 V`, `限流最低 ${f2(LIMIT_MIN.U)} V`, `滑片：A 端 → B 端`, `灯压最高 ${f2(DIV_MAX.U)} V`],
  [`8 点：0.20 V → 2.30 V`, `每点算 R = U/I`, `坐标纸横轴 U / 纵轴 I`, `逐点描、连成光滑曲线`],
  [`0 V 冷态 ${f2(COLD_R)} Ω`, `2.5 V 额定 ${f2(RATED.R)} Ω`, `电阻涨 ${(RATED.R / COLD_R).toFixed(1)} 倍`, `${FIXED_R} Ω 定值电阻对照`],
]

const STEP_CANVAS = [
  [
    '六件器材：学生电源 3 V → 开关 → 滑动变阻器 → 小灯泡 → 电流表 → 电压表',
    '滑变接**三端**：下左 A 与下右 B 接电源两端（整根丝跨在电源上），上柱 D 取输出',
    '灯与电流表串联；电压表只并在灯两端（外接）—— 灯丝电阻小，外接误差只有 0.3%',
    '开关断开、滑片在 A 端：此刻灯两端电压正好 0.00 V',
  ],
  [
    '闭合开关，滑片从 A 端慢慢推向 B 端：A→P 这一段变长，取出的电压 U 就变大',
    `灯压 0.00 V → ${f2(DIV_MAX.U)} V 连续可调；灯从「不亮」到「微红」到「正常发光」`,
    `对照：限流接法滑到最右（串满 ${RHEO_MAX} Ω）最低也只到 ${f2(LIMIT_MIN.U)} V —— 0 V 附近的点根本测不到`,
    '这就是为什么测伏安特性必须用分压接法，不能用限流',
  ],
  [
    '滑片逐点停到 8 个位置，每点同时读两表：电压 U、电流 I，顺手算 R = U/I',
    `第 1 点 ${f2(POINTS[0].U)} V / ${f3(POINTS[0].I)} A → R = ${f2(POINTS[0].R)} Ω`,
    `第 8 点 ${f2(POINTS[7].U)} V / ${f3(POINTS[7].I)} A → R = ${f2(POINTS[7].R)} Ω（同一只灯，R 已涨 5 倍多）`,
    '点一个描一个：横轴电压、纵轴电流，8 个点连成一条越走越平的曲线',
  ],
  [
    '曲线斜率 ΔI/ΔU 越来越小 ⇒ 同一段电压里电流涨得越来越少 ⇒ R 在变大',
    `8 Ω 定值电阻是**一条直线**（R 不变）；小灯泡是**曲线**（R 随温度变）`,
    `0 V 冷态 ${f2(COLD_R)} Ω → 2.5 V 额定 ${f2(RATED.R)} Ω，涨了约 ${(RATED.R / COLD_R).toFixed(1)} 倍`,
    '灯丝温度升高 → 电阻率变大 → 电阻变大：这就是曲线向下弯的全部原因',
  ],
]

/* ==================== 六栏文案 ==================== */
const LESSON = {
  purpose: '会用**分压接法**把灯压从 **0 V** 起连续调到额定 2.5 V，逐点测 8 组 (U, I) 描出 **I–U 曲线**，并解释它为什么**向下弯**。',
  principle: [
    '**① 原理**：`R = U/I`。电压表测 U、电流表测 I，逐点算 R、逐点描点，连成曲线。',
    '**② 分压接法**：滑变整根丝（A–B）跨在电源两端，负载接在「A 端 + 滑片 P」之间 ⇒ 取出的电压 `U_AP` 随滑片位置连续变化，滑片到 A 端时 **U = 0**。',
    `**③ 为什么不用限流**：限流接法把滑变串进回路，滑到阻值最大（${RHEO_MAX} Ω）灯压仍有 **${f2(LIMIT_MIN.U)} V**，0 V 附近的点测不了。`,
    '**④ 电流表外接**：灯丝电阻只有 1.2 ~ 8.3 Ω，外接误差 `R/R_V ≈ 0.3%`；内接要 `R_A/R ≈ 1.2% ~ 8%`，所以选外接。',
    '**⑤ 灯丝不是定值电阻**：`R = R0(1 + b·U·I)`，冷态 `R0 = 1.20 Ω`，通电升温后 2.5 V 时 `R ≈ 8.33 Ω`。',
  ].join('\n'),
  apparatus: [
    `**① Tab1（实验演示）**：学生电源（E = ${f2(E)} V，r = 0.1 Ω）、开关、滑动变阻器（${RHEO_MAX} Ω 2 A，**分压三端**）、小灯泡（${BULB.Ur} V ${BULB.Ir} A）、电流表（${A_FS} A 档，内阻 ${R_A} Ω，串在灯支路）、电压表（${V_FS} V 档，内阻 ${R_V / 1000} kΩ，只并在灯两端）。`,
    '**② Tab2（自己动手）**：同一套 6 件 1:1 实拍器材（电源 / 开关 / 滑变 / 小灯泡 / 电流表 / 电压表），台上按**分压**接法接线（滑变三端：A 接电源 −、B 经闸刀接电源 +、上柱 D 送电流表），逐点读 (U, I)。',
    `**③ 量程口径**：灯压最高 ${f2(DIV_MAX.U)} V < 电压表 ${V_FS} V 档；灯流最高 ${f3(RATED.I)} A < 电流表 ${A_FS} A 档，两表都留一半以上余量。`,
  ].join('\n'),
  steps: [
    [
      '点「▶ 演示」：6 件器材依次点亮 —— **电源 → 开关 → 滑动变阻器 → 小灯泡 → 电流表 → 电压表**。',
      '看清滑变是**三端接法**：下左 **A**、下右 **B** 接电源两端，上柱 **D** 取输出（滑片 P 与 D 同电位）。',
      '电流表**串**在灯支路里、电压表**只并**在灯两端 —— 这就是「外接」，灯丝电阻小，外接误差只有 0.3%。',
    ],
    [
      '点「▶ 演示」：开关闭合，滑片从 **A 端**（灯压 0 V）慢慢推向 **B 端**。',
      `灯压从 **0.00 V** 连续升到 **${f2(DIV_MAX.U)} V**，灯由不亮 → 微红 → 正常发光。`,
      `对照红虚线：限流接法最低只能到 **${f2(LIMIT_MIN.U)} V** —— 0 V 附近的点根本测不到，所以必须分压。`,
    ],
    [
      '滑片逐点停到 8 个位置，每点同时读两表：**U、I** 记进表格，顺手算 **R = U/I**。',
      `8 个点从 **${f2(POINTS[0].U)} V / ${f3(POINTS[0].I)} A（R = ${f2(POINTS[0].R)} Ω）** 到 **${f2(POINTS[7].U)} V / ${f3(POINTS[7].I)} A（R = ${f2(POINTS[7].R)} Ω）**。`,
      '点一个描一个：坐标纸横轴 U、纵轴 I，8 个点连成一条**越走越平**的曲线。',
    ],
    [
      '看曲线形状：**斜率 ΔI/ΔU 越来越小** ⇒ 同一段电压里电流涨得越来越少 ⇒ R 在变大。',
      `旁边绿色虚线是 **${FIXED_R} Ω 定值电阻**：一条**直线**（R 不变）；小灯泡是**曲线**（R 随温度变）。`,
      `结论：**R 从 0 V 的 ${f2(COLD_R)} Ω 涨到 2.5 V 的 ${f2(RATED.R)} Ω（约 ${(RATED.R / COLD_R).toFixed(1)} 倍）** —— 灯丝温度升高，电阻变大。`,
    ],
  ],
  notes: [
    [
      '⚠ 滑变必须**两下 + 一上**三端接：只接两下柱 = 整根丝跨电源、滑片不起作用；只接一上一下 = 那叫限流。',
      '电流表串在灯支路、电压表只跨灯两端；把电压表跨到「灯 + 电流表」上就变成内接，R 会偏大。',
      '接线时开关必须断开，滑片先放到 A 端（灯压 0 V）。',
    ],
    [
      `⚠ 合闸瞬间灯压必须是 0 V：滑片没在 A 端就合闸，灯丝冷态只有 ${f2(COLD_R)} Ω，电流瞬间冲到 0.5 A 以上。`,
      `本台电源 3 V、灯额定 2.5 V：滑片推到 B 端是 ${f2(DIV_MAX.U)} V，**超额定 17%**，真实灯丝会加速老化。`,
      '测量时读数别长时间停在 2.5 V 以上。',
    ],
    [
      '每换一个电压点要**等读数稳定**再记（灯丝热惯性约 0.3 s；本演示给的就是稳定值）。',
      '同一电压不要重复记两次；8 个点按电压从小到大排。',
      '⚠ 灯丝电阻**不能求平均**：8 个点的 R 各不相同，平均值没有物理意义。',
    ],
    [
      '⚠ 不要用「R 的平均值」当灯丝电阻：R 是随温度变的量，只能说「某个电压下 R 是多少」。',
      '曲线不是直线 ⇒ 小灯泡**不是**线性元件，欧姆定律只对**恒温**导体成立。',
      '别把「曲线下弯」说成「电流越大电阻越小」—— 正好相反。',
    ],
  ],
  conclusion: [
    '分压接法：**两下柱接电源、上柱取输出**；电流表外接（串在灯支路）、电压表只并在灯两端。',
    `**只有分压能把灯压从 0 V 起调**：本台 0.00 → ${f2(DIV_MAX.U)} V 连续；限流最低 ${f2(LIMIT_MIN.U)} V，0 V 附近测不了。`,
    `8 点实测：**${f2(POINTS[0].U)} V / ${f3(POINTS[0].I)} A（${f2(POINTS[0].R)} Ω）** → **${f2(POINTS[7].U)} V / ${f3(POINTS[7].I)} A（${f2(POINTS[7].R)} Ω）**，R 一路变大。`,
    `曲线向下弯 ⇒ **灯丝电阻随温度升高而变大**：0 V 冷态 **${f2(COLD_R)} Ω** → 2.5 V 额定 **${f2(RATED.R)} Ω**（×${(RATED.R / COLD_R).toFixed(1)}）；灯不是线性元件。`,
  ],
  primaryIdle: ['▶ 演示：认器材与分压接法', '▶ 演示：灯压从 0 起调', '▶ 演示：8 点记录与描点', '▶ 演示：曲线与结论'],
  primaryDone: ['↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍', '↺ 再看一遍'],
}

const FOOT_FULL = `口径：E = ${f2(E)} V、r = 0.1 Ω；滑变 ${RHEO_MAX} Ω 2 A（分压三端：下柱 A/B 接电源、上柱 D 取输出）；灯 ${BULB.Ur} V ${BULB.Ir} A（冷态 ${f2(COLD_R)} Ω、2.5 V 时 ${f2(RATED.R)} Ω）；A 表 ${A_FS} A 档、V 表 ${V_FS} V 档。8 点：${f2(POINTS[0].U)} V / ${f3(POINTS[0].I)} A → ${f2(POINTS[7].U)} V / ${f3(POINTS[7].I)} A。分压可到 0.00 V，限流最低 ${f2(LIMIT_MIN.U)} V。画面可点开关、拖滑片（「▶ 演示」或切步恢复自动）。`
const FOOT_COMPACT = `E ${f2(E)} V、滑变 ${RHEO_MAX} Ω（分压）；灯 ${BULB.Ur} V ${BULB.Ir} A。8 点 ${f2(POINTS[0].U)}→${f2(POINTS[7].U)} V，R ${f2(POINTS[0].R)}→${f2(POINTS[7].R)} Ω；分压 0.00 V 起，限流最低 ${f2(LIMIT_MIN.U)} V。`

const TAB1 = '📊 实验演示'
const TAB2 = '🔧 自己动手'
const RIGHT_TIP = '人教版必修三 · 第十一章 电学实验 · 测绘小灯泡伏安特性曲线'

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
function pointsShownAt(t) {
  let n = 0
  for (let i = 0; i < POINTS.length; i += 1) {
    if (t >= TL2.START + i * TL2.STEP + TL2.MOVE) n += 1
  }
  return n
}

function ratioAnimAt(t, i) {
  const t0 = TL2.START + i * TL2.STEP
  const from = i === 0 ? 0 : POINTS[i - 1].ratio
  const to = POINTS[i].ratio
  if (t <= t0) return from
  if (t >= t0 + TL2.MOVE) return to
  return from + (to - from) * smooth((t - t0) / TL2.MOVE)
}

function stateOf(step, t, user) {
  if (step === 0) {
    const hl = TL0.P.filter((v) => t >= v).length - 1
    return { on: false, lever: 0, ratio: 0, U: 0, I: 0, R: COLD_R, P: 0, hlIdx: Math.max(-1, hl), points: [], flow: user.flow || 0, manual: false }
  }
  if (step === 1) {
    const lever = user.sw !== null ? (user.sw ? 1 : 0) : clamp01((t - TL1.CLOSE) / (TL1.CLOSE1 - TL1.CLOSE))
    const on = lever >= 0.999
    const ratio = user.r !== null
      ? clamp01(user.r)
      : smooth((t - TL1.R0) / (TL1.R1 - TL1.R0))
    const c = solveDivider(ratio, on)
    return { on, lever, ratio, U: c.U, I: c.I, R: c.R, P: c.P, hlIdx: -1, points: [], flow: user.flow || 0, manual: user.sw !== null || user.r !== null }
  }
  if (step === 2) {
    const n = user.r !== null ? 0 : pointsShownAt(t)
    const i = user.r !== null ? null : Math.min(POINTS.length - 1, Math.floor((t - TL2.START) / TL2.STEP))
    const ratio = user.r !== null ? clamp01(user.r) : ratioAnimAt(t, Math.max(0, i))
    const c = solveDivider(ratio, true)
    return {
      on: true, lever: 1, ratio, U: c.U, I: c.I, R: c.R, P: c.P, hlIdx: -1,
      points: POINTS.slice(0, Math.max(0, n)), flow: user.flow || 0, manual: user.r !== null, recorded: n,
    }
  }
  return {
    on: true, lever: 1, ratio: R_RATED, U: RATED.U, I: RATED.I, R: RATED.R, P: RATED.P, hlIdx: -1,
    points: POINTS, flow: user.flow || 0, manual: false, recorded: POINTS.length,
  }
}

/* ==================== 组件 ==================== */
export default function BulbIVCurveScene() {
  const { compact, portrait } = useStageLayout()
  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false, dinged: false, clock: 0, flow: 0, sw: null, r: null })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const dragRef = useRef(false)
  const lastKey = useRef('')
  const tab2Ref = useRef(defaultTab2State())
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
      if (ui.on) s.flow += dt * (18 + 320 * ui.I)
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      if (w && h) {
        const dpr = Math.min(devicePixelRatio || 1, 2)
        const cw = Math.round(w * dpr)
        const ch = Math.round(h * dpr)
        if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch }
        const L = ecLayout(w, h)
        const sc = L.k * dpr
        /* QA 探针：开关中心 / 滑片丝体区域（CSS px，供 scripts/qa-elec-bulbIVCurve.cjs 点击） */
        if (s.step <= 1) {
          const LG = divGeom(ecGeom(L))
          canvas.dataset.swpt = `${Math.round(w / 2 + LG.swX * L.k)},${Math.round(h / 2 + LG.yB * L.k)}`
          canvas.dataset.rheopt = `${Math.round(w / 2 + (LG.bxL - 6 * LG.s) * L.k)},${Math.round(h / 2 + (LG.yBox - LG.boxH * 0.5) * L.k)},${Math.round((LG.RW + 12 * LG.s) * L.k)}`
        } else {
          canvas.dataset.swpt = ''
          canvas.dataset.rheopt = ''
        }
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.setTransform(sc, 0, 0, sc, canvas.width / 2, canvas.height / 2)
        try {
          drawScene(ctx, L, s.step, s.t, { ...ui, pills: pillsFor(s.step) }, {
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
      const key = `${s.step}|${done ? 1 : 0}|${s.run ? 1 : 0}|${s.sw === null ? 'a' : s.sw ? 'c' : 'o'}|${s.r === null ? 'a' : s.r.toFixed(3)}|${ui.on ? 1 : 0}|${Math.floor(s.t * 10)}|${ui.recorded || 0}`
      if (key !== lastKey.current) { lastKey.current = key; flushSync(bump) }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    return () => { if (animRef.current) cancelAnimationFrame(animRef.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function pillsFor(step) {
    if (step === 0) return [['滑变三端：A、B 接电源', '#A5D6A7'], ['上柱 D 取输出', '#90CAF9'], ['V 只并灯 → 外接', '#FFD54F']]
    if (step === 1) return [['分压：0.00 V 起', '#A5D6A7'], [`限流最低 ${f2(LIMIT_MIN.U)} V`, '#FF8A80'], ['滑片 A → B', '#7DD3FC']]
    if (step === 2) return [['逐点读 (U, I)', '#7DD3FC'], ['R = U/I', '#FFD54F'], ['点一个描一个', '#A5D6A7']]
    return [['曲线下弯 ⇒ R 变大', '#FFD54F'], [`${f2(COLD_R)} Ω → ${f2(RATED.R)} Ω`, '#FF8A80'], [`${FIXED_R} Ω 是直线`, '#A5D6A7']]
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
    if (S.current.tab === 2) {
      tab2Ref.current = defaultTab2State()
      setTab(1)
      S.current.tab = 1
      chooseStep(0)
      return
    }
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
    const LG = divGeom(ecGeom(L))
    const dx = (pos.x - pos.w / 2) / L.k
    const dy = (pos.y - pos.h / 2) / L.k
    /* 开关热区 */
    if (Math.abs(dx - LG.swX) <= LG.hSw + 12 * LG.s && Math.abs(dy - LG.yB) <= 20 * LG.s) {
      const st = stateOf(cur.step, cur.t, cur)
      cur.sw = !st.on
      lastKey.current = ''
      bump()
      return
    }
    /* 滑变丝体热区：拖滑片（从杆线到筒底都算） */
    const onRheo = dx >= LG.bxL - 10 * LG.s && dx <= LG.bxR + 10 * LG.s && dy >= LG.yT - 14 * LG.s && dy <= LG.yBoxBot + 6 * LG.s
    if (!onRheo) return
    if (e.preventDefault) e.preventDefault()
    try { canvas.setPointerCapture?.(e.pointerId) } catch { /* 忽略 */ }
    dragRef.current = true
    cur.r = clamp01((dx - LG.bxL) / LG.RW)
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
    const LG = divGeom(ecGeom(L))
    const dx = (pos.x - pos.w / 2) / L.k
    cur.r = clamp01((dx - LG.bxL) / LG.RW)
    lastKey.current = ''
  }, [])

  const onCanvasUp = useCallback(() => {
    dragRef.current = false
    lastKey.current = ''
  }, [])

  const primaryLabel = !s.run ? LESSON.primaryIdle[step] : done ? LESSON.primaryDone[step] : '正在演示：请观察左侧画布…'

  /* 侧栏 live 卡（与画布同源同值） */
  let liveItems
  if (step === 0) {
    liveItems = [
      ['电源 E', `${f2(E)} V`, '#B26A00', '电源'],
      ['滑变（分压）', `${RHEO_MAX} Ω`, '#B26A00', '滑变'],
      ['小灯泡', `${BULB.Ur} V ${BULB.Ir} A`, '#E65100', '小灯泡'],
    ]
  } else if (step === 1) {
    liveItems = [
      ['电压表 U', `${f2(ui.U)} V`, ui.on ? '#2E7D32' : '#78909C', 'U'],
      ['电流表 I', `${f3(ui.I)} A`, ui.on ? '#1565C0' : '#78909C', 'I'],
      ['R = U/I', ui.U > 0.02 ? `${f2(ui.R)} Ω` : `${f2(COLD_R)} Ω（冷态）`, ui.on ? '#C62828' : '#78909C', 'R'],
    ]
  } else if (step === 2) {
    liveItems = [
      ['已记点数', `${ui.recorded || 0} / ${POINTS.length}`, '#2E7D32', '已记'],
      ['当前电压', `${f2(ui.U)} V`, '#1565C0', 'U'],
      ['当前 R', `${f2(ui.R)} Ω`, '#C62828', 'R'],
    ]
  } else {
    liveItems = [
      ['0 V 冷态 R', `${f2(COLD_R)} Ω`, '#1565C0', '冷态'],
      ['2.5 V 额定 R', `${f2(RATED.R)} Ω`, '#C62828', '额定'],
      ['电阻倍数', `×${(RATED.R / COLD_R).toFixed(1)}`, '#E65100', '倍数'],
    ]
  }

  const footNote = compact ? FOOT_COMPACT : FOOT_FULL
  const title = '测绘小灯泡伏安特性曲线'

  if (tab === 2) {
    return (
      <SceneShell title={title} tab={tab} onTabChange={changeTab} onReset={resetAll} tab1Label={TAB1} tab2Label={TAB2}>
        <BulbIVCurveTab2 state={tab2Ref.current} compact={compact} />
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
              data-u={ui.U.toFixed(3)}
              data-i={ui.I.toFixed(4)}
              data-rec={ui.recorded || 0}
              data-sw={s.sw === null ? 'auto' : s.sw ? 'closed' : 'open'}
            />
          </div>
        </div>

        <aside className="scene-side" data-mp-keep="1" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div style={{ minWidth: 0 }}>
                <div style={{ ...styles.panelTitle, ...(compact ? { fontSize: 14.5, whiteSpace: 'nowrap' } : null) }}>{compact ? '小灯泡伏安特性' : '⚡ 测绘小灯泡伏安特性曲线'}</div>
                {!compact && <div style={styles.panelSub}>{RIGHT_TIP}</div>}
              </div>
              {!compact && <span style={styles.badge}>电学 · 非线性元件</span>}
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

            {step === 2 && (
              <Section title="实测数据" color="#1565C0">
                <div data-role="data" style={styles.table}>
                  <div style={{ ...styles.tr, ...styles.trHead }}>
                    <span style={styles.th}>序号</span>
                    <span style={styles.th}>U / V</span>
                    <span style={styles.th}>I / A</span>
                    <span style={styles.th}>R / Ω</span>
                  </div>
                  {POINTS.map((p, i) => {
                    const on = i < (ui.recorded || 0)
                    return (
                      <div key={i} style={{ ...styles.tr, opacity: on ? 1 : 0.28 }}>
                        <span style={styles.td}>{i + 1}</span>
                        <span style={styles.td}>{on ? f2(p.U) : '—'}</span>
                        <span style={styles.td}>{on ? f3(p.I) : '—'}</span>
                        <span style={styles.td}>{on ? f2(p.R) : '—'}</span>
                      </div>
                    )
                  })}
                </div>
              </Section>
            )}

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
  table: { display: 'flex', flexDirection: 'column', gap: 1, background: '#E8EEF3', borderRadius: 8, overflow: 'hidden', border: '1px solid #E0E8EF' },
  tr: { display: 'grid', gridTemplateColumns: '38px 1fr 1fr 1fr', background: '#FFFFFF', padding: '3px 8px', fontSize: 12.2, lineHeight: 1.7 },
  trHead: { background: '#F2F7FB', fontWeight: 800, color: '#5B6B77' },
  th: { fontSize: 11.5, color: '#64757F', fontWeight: 800, textAlign: 'right' },
  td: { textAlign: 'right', fontFamily: 'Consolas, "Courier New", monospace', color: '#25404F' },
}