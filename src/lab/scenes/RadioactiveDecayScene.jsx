/**
 * RadioactiveDecayScene.jsx — 「放射性衰变与半衰期模拟」Tab1 实验演示（四步墨线动画）
 *
 * 四步：
 *   ① 衰变与统计：200 个原子核随机衰变（实心=未衰变，空心=已衰变），N–t 曲线按 N(t) = N₀(1/2)^(t/T½) 指数下降；
 *   ② 半衰期：每过 1 个 T½ 剩余核数减半：N₀ → N₀/2 → N₀/4 → N₀/8；剩 1/4 用时 2T½；
 *   ③ 统计规律：N₀ = 100 / 200 / 400 的归一化实测曲线（N₀ 越大越平滑、越接近理论）；半衰期与温度、压强、电场、化合无关；
 *   ④ 三种射线穿透对比：α（一张纸挡住）、β（穿纸、3 mm 铝板挡住）、γ（穿纸穿铝、5 cm 铅板才明显减弱）。
 *
 * 画布设计坐标 620×380（原点居中），与 BohrScene / RutherfordScene / PhotoelectricScene 版式一致：
 *   标题 (−300,−177)，步骤胶囊 (−300,−166)，主内容 −138..70，底部三卡 y=76..116，总结胶囊 y=172。
 *   Tab2 由 <NbRadioactiveLab /> 提供（左实验场景 + 右器材台）。
 */
import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbRadioactiveLab from './NbRadioactiveLab'
import { chip } from './brownianRig'
import {
  DEMO_SEED,
  N0_DEFAULT,
  RAY_TYPES,
  T_HALF_DEFAULT,
  countRemaining,
  mulberry32,
  sampleDecayTimes,
  theoryCurve,
} from './decayModel'

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", "PingFang SC", sans-serif'

const INK = '#37474F'
const C_RED = '#C62828'
const C_BLUE = '#1565C0'
const C_TEAL = '#00838F'
const C_ORANGE = '#E65100'
const C_PURPLE = '#6A1B9A'
const C_GREEN = '#2E7D32'

/* ---------------- 模型数据（确定性抽样，便于动画可复现） ---------------- */
const T_D = T_HALF_DEFAULT // 10 s（慢动示意）
const TA = 25 // 步骤①演示到 t = 25 s（2.5 个 T½）
const S0 = sampleDecayTimes(N0_DEFAULT, T_D, mulberry32(DEMO_SEED)) // 200 个核的衰变时刻（升序）
const T1_MEAS = S0[N0_DEFAULT / 2 - 1] // 第 100 个核衰变的时刻 = 剩一半的实测 t₁
const S100 = sampleDecayTimes(100, T_D, mulberry32(DEMO_SEED + 11))
const S200 = sampleDecayTimes(200, T_D, mulberry32(DEMO_SEED + 22))
const S400 = sampleDecayTimes(400, T_D, mulberry32(DEMO_SEED + 33))

const GRID_N = 121
const GRID_DT = 0.25
function makeGrid(times) {
  const arr = new Int32Array(GRID_N)
  let idx = 0
  for (let k = 0; k < GRID_N; k++) {
    const t = k * GRID_DT
    while (idx < times.length && times[idx] <= t) idx++
    arr[k] = idx
  }
  return arr
}
const G100 = makeGrid(S100)
const G200 = makeGrid(S200)
const G400 = makeGrid(S400)

const DUR = [7.6, 7.6, 7.4, 7.8]
const clamp01 = v => Math.max(0, Math.min(1, v))

const STEPS = [
  { short: '① 衰变', name: '① 放射性衰变：200 个核随机衰变，N 按指数规律减少' },
  { short: '② 半衰期', name: '② 半衰期 T½：每过一个 T½ 剩一半，N₀ → N₀/2 → N₀/4 → N₀/8' },
  { short: '③ 统计', name: '③ 统计规律：N₀ 越大涨落越小；半衰期与外界条件无关' },
  { short: '④ 射线', name: '④ α、β、γ 射线穿透对比：纸 / 3 mm 铝板 / 5 cm 铅板' },
]

const LESSON = {
  purpose: '通过模拟大量原子核的随机衰变，认识放射性衰变的统计规律，理解半衰期的概念与 N(t) = N₀(1/2)^(t/T½) 的含义，知道半衰期由原子核内部结构决定、与外界条件无关；通过对比 α、β、γ 三种射线穿过纸、铝板、铅板的情况，掌握三种射线的穿透能力差异及辐射防护的基本方法。',
  principle: '放射性衰变是原子核自发地放出 α 粒子（⁴₂He 核）或 β 粒子（高速电子）、常伴随 γ 射线（高能光子）的过程。单个原子核何时衰变是不可预测的随机事件；但对大量原子核，剩余未衰变的核数按指数规律减少：N(t) = N₀·(1/2)^(t/T½)。其中 T½ 叫半衰期 —— 每经过一个半衰期，剩余核数减半（N₀ → N₀/2 → N₀/4 → …），剩 1/4 用 2 个 T½，剩 N₀/2ⁿ 用 n 个 T½；过任意时刻继续观察，“再过一个 T½ 剩一半”仍然成立。半衰期是大量原子核的统计规律：初始核数 N₀ 越大，实测涨落越小；它只由原子核本身决定，与温度、压强、电场、化学状态均无关。三种射线：α 射线是氦核流（+2e），电离最强、穿透最弱（一张纸就能挡住，空气中只走几厘米）；β 射线是高速电子流（−e），电离较强、穿透居中（几毫米铝板可挡住，空气中可达几米）；γ 射线是高能光子（电磁波，不带电），电离最弱、穿透最强（几厘米厚铅板才能明显减弱）。',
  apparatus: '演示动画：200 个原子核的随机衰变网格、N–t 曲线、半衰期阶梯图、三种射线穿透对比图；实验用（见「自己动手」）：放射源（铅屏蔽罐，α / β / γ 源芯）、吸收片（一张纸 / 3 mm 铝板 / 5 cm 铅板）、G-M 计数管、计数主机。真实实验使用放射源必须在老师指导下进行，遵守辐射防护规定。',
}

const HANDS_ON = {
  goal: '装配「放射源衰变与盖革计数实验台」：用铅屏蔽罐里的放射源、吸收片架、G-M 计数管、计数主机，测量剩余核数 N 随时间的变化，体会半衰期规律；再换源芯和吸收片，比较 α、β、γ 射线的穿透能力。',
  apparatus: '① 放射源（铅屏蔽罐 + 准直孔，源芯可选 α 源 ²¹⁰Po、β 源 ⁹⁰Sr、γ 源 ⁶⁰Co）；② 吸收片架（插槽插片：一张纸 ≈0.1 mm、3 mm 铝板、5 cm 铅板）；③ G-M 计数管（盖革–米勒计数管，左端薄云母窗）；④ 计数主机（数字显示计数与计数率，每次计数“滴”一声）。',
  steps: [
    '按顺序装配 4 件器材：① 放射源 → ② 吸收片架 → ③ G-M 计数管 → ④ 计数主机（点右侧橙色「▶」按钮，或直接点画布上亮着的虚线框）。',
    '装好后默认：α 源 ²¹⁰Po · 不放吸收片 · 半衰期设定 T½ = 10 s（慢动示意）· 初始核数 N₀ = 200。点「▶ 开始计时衰变」：画布下方的原子核（实心=未衰变，空心=已衰变）逐个衰变，每衰变一个核就从准直孔射出 1 个 α 粒子射入 G-M 计数管，计数主机 +1 并“滴”一声。',
    '观察「剩余核 N」与上方 N–t 曲线：剩一半时出现记录 t₁ = … s，剩 1/4 时出现记录 t₂ = … s，随后自动停止 —— 看 t₂/t₁ 是否约等于 2，实测半衰期是否接近设定的 10 s（单个样品总有统计涨落）。',
    '把 N₀ 换成 400 或 100、拖 T½ 滑块（5–20 s）再测：半衰期只由设定的核素决定，与 N₀ 无关，N₀ 越大实测的 t₁ 越接近设定值。点「↺ 再测一次」用同一批样品重测，两次的 t₁ 会略有不同 —— 统计涨落。',
    '鉴别三种射线：换源芯（α / β / γ）与吸收片（无 / 纸 / 铝板 / 铅板）再计时看计数与透过率：α 源 + 纸 → 计数 0（全被挡住）；β 源 + 纸 → 约 80% 透过，换铝板 → 几乎为 0；γ 源 + 纸/铝 → 计数几乎不变，换铅板 → 约 18% 透过（明显减弱）。',
  ],
  note: '实验台为写实示意画法（侧视，1 px ≈ 1.8 mm：铅罐约 11×13 cm、准直孔 Ø≈1 cm、G-M 计数管长约 11 cm、计数主机 32×25 cm、铝板 3 mm、铅板 50 mm）。T½ = 5–20 s 为慢动示意（²¹⁰Po 真实半衰期约 138 天，⁹⁰Sr 约 28.8 年，⁶⁰Co 约 5.27 年）。透过率为课堂对比用的相对示意值（α：纸后 0；β：纸后 80%、铝板后 2%；γ：纸后 95%、铝板后 88%、铅板后 18%）。计时中换吸收片 / 源芯会复用同一批样品与同一组随机数、并从 t = 0 重新计时，计数单调减少，可直接对比。真实实验使用放射源须在教师指导下进行，遵守“时间、距离、屏蔽”的防护原则。',
}

const STEP_GUIDE = [
  [
    '点击「▶ 演示」：左边出现 200 个原子核（实心蓝点 = 未衰变），计时开始后它们随机地逐个变成空心灰圈（已衰变，放出 α 或 β 粒子，常伴随 γ 射线）。',
    '盯住任意一个核：说不准它哪一刻衰变 —— 单个核的衰变是随机的、不可预测的。',
    '右边 N–t 曲线（蓝色实线）像“阶梯”一样下降，虚线是理论曲线 N = N₀(1/2)^(t/T½)（T½ = 10 s，慢动示意）：t = 10 s 剩 100 个、t = 20 s 剩 50 个。',
    '观察「剩余 N」读数：200 → 100 → 50 → 25 …每过 10 s 减半 —— 大量核的衰变服从指数规律。',
  ],
  [
    '点击「▶ 演示」：左边 N₀ = 200 个核的长条，每到一个 T½ = 10 s 就“缩短一半”。',
    't = 0：N = 200（N₀）；经过 1 个 T½ = 10 s：N = 100（N₀/2）；经过 2 个 T½ = 20 s：N = 50（N₀/4）；经过 3 个 T½ = 30 s：N = 25（N₀/8）。',
    '右边 N–t 网格图用粗阶梯线标出这三个点：剩一半用时一个 T½，剩 1/4 用时两个 T½（t₂ = 2t₁）。',
    '注意：不是“减到 0”也不是“减半后再减半就没有了”—— 每过一个 T½ 都恰好剩下前一刻的一半，永远不会在有限时间内减为 0。',
  ],
  [
    '点击「▶ 演示」：左边画出 N₀ = 100、200、400 三组样品的归一化实测曲线（纵轴 N/N₀，横轴 t/T½），都围绕理论虚线 0.5^(t/T½) 下降。',
    '对比三条曲线：N₀ = 100（橙）台阶感最强、涨落最大；N₀ = 400（蓝）最平滑、最贴近理论虚线 —— N₀ 越大，统计规律越准确。',
    '右边依次检验四个条件（升温加热、低温冷却、加电场/加压、制成化合物），结论都是：半衰期 T½ 不变！',
    '半衰期只由原子核内部结构决定；它是大量原子核的统计规律 —— 对只有几个核的样品谈“半衰期”没有意义。',
  ],
  [
    '点击「▶ 演示」：左边从上到下是三行放射源（α 红、β 蓝、γ 紫），射线依次射向一张纸（0.1 mm）、3 mm 铝板和 5 cm 铅板。',
    'α 射线（⁴₂He 核流）：刚射出就被一张纸挡住 —— 穿透能力最弱；但它的电离能力最强（空气中射程也只有 3–5 cm）。',
    'β 射线（高速电子流）：穿过了一张纸，但被 3 mm 铝板挡住 —— 穿透能力居中；空气中可达几米。',
    'γ 射线（高能光子）：穿过纸和铝板后几乎不变，只有 5 cm 厚的铅板才使它明显减弱（仍有少量透过）—— 穿透能力最强、电离能力最弱。所以防 γ 射线要用厚铅板，防 α 射线一张纸就够。',
  ],
]

const STEP_NOTES = [
  [
    '放射性衰变是原子核自发的、不可逆的过程：放出的射线来自原子核内部，与原子核外的电子（温度、压强、化学变化等）无关。',
    '单个原子核的衰变时刻不可预测，但大量原子核的衰变遵循统计规律：N(t) = N₀(1/2)^(t/T½)，其中 T½ 为半衰期。',
    '半衰期是“剩余核数减为原来一半所用的时间”，不是“用完一半的时间”也不是“减一半就没有了”：无论剩多少，每过一个 T½ 都再剩一半。',
    '演示中 T½ = 10 s 是慢动示意值：真实的 ²¹⁰Po 半衰期约 138 天，⁹⁰Sr 约 28.8 年，⁶⁰Co 约 5.27 年。',
  ],
  [
    '公式 N = N₀(1/2)^(t/T½)：N 为经过时间 t 后剩余的核数，N₀ 为初始核数（不能理解为“已经衰变的核数”）。',
    '几个常用结果：剩 N₀/2 用 1 个 T½；剩 N₀/4 用 2 个 T½；剩 N₀/8 用 3 个 T½；剩 N₀/2ⁿ 用 n 个 T½。反过来，已衰变掉 N₀/2 时需要 1 个 T½，已衰变掉 3N₀/4 时需要 2 个 T½。',
    '“再过一个 T½ 剩一半”对任意时刻都成立：例如从剩 3/4 开始计时，过一个 T½ 后剩下 3/8。',
    '半衰期很长时（如 ²³⁸U 约 45 亿年），在有限时间内衰变掉的核很少，剩余数近似不变。',
  ],
  [
    '统计规律：对大量原子核才能谈半衰期。N₀ = 100 时剩一半的时刻可能与理论值相差较大，N₀ = 400 时涨落更小 —— N₀ 越大越接近理论值。',
    '实验中若测得 t₁ 与设定值 T½ 略有偏差，不是规律错了，而是单个样品的统计涨落；可增大 N₀ 或多次测量取平均减小偏差。',
    '半衰期由原子核内部结构决定，与宏观条件（温度、压强、电场、磁场、是否形成化合物、处于单质还是化合物）无关 —— 不能通过加压、加热“加速”或“减慢”放射性衰变。',
    '很多放射性元素衰变时会同时放出 α、β、γ 中的两种或三种；医学与考古中的“碳-14 测年”就是利用 ¹⁴C 的半衰期（约 5730 年）。',
  ],
  [
    '三种射线的本质：α 射线 = 氦核（⁴₂He）流，带 +2e 电荷、质量 4 u、速度约 0.1c；β 射线 = 高速电子流，带 −e、速度约 0.99c；γ 射线 = 高能光子（电磁波），不带电、静质量为 0、速度等于光速 c。',
    '穿透能力：γ > β > α。α 一张纸就能挡住；β 几毫米铝板可挡住；γ 需要几厘米厚的铅板才能明显减弱。电离能力正好相反：α > β > γ（穿透越强、电离越弱）。',
    '射线穿透的“示意值”：α 经纸后透过率 0；β 经纸后约 80%、经 3 mm 铝板后约 2%；γ 经纸后约 95%、经 3 mm 铝板后约 88%、经 5 cm 铅板后约 18%，与课堂对比实验口径一致。',
    '辐射防护三原则：时间（尽量短）、距离（尽量远）、屏蔽（α 用纸即可、β 用铝板、γ 用铅板等厚材料）；实际使用放射源必须严格遵守实验室安全规定。',
  ],
]

const CONCLUSION = [
  '放射性衰变是原子核自发的随机过程：单个原子核何时衰变不可预测，但对大量原子核，剩余核数按指数规律减少 N(t) = N₀·(1/2)^(t/T½)。200 个核（示意 T½ = 10 s）逐个衰变：t = 10 s 剩约 100 个、t = 20 s 剩约 50 个，实测曲线与理论曲线吻合 —— 衰变遵循统计规律。',
  '半衰期 T½ 是剩余核数减为原来一半所需的时间：每过 1 个 T½ 剩余核数减半，N₀ → N₀/2 → N₀/4 → N₀/8；剩 1/4 用时 2 个 T½（t₂ = 2t₁），且“从任意时刻起再过一个 T½ 剩一半”都成立，有限时间内剩余核数不会减为 0。',
  '半衰期是大量原子核的统计规律：初始核数 N₀ 越大，实测曲线涨落越小、越接近理论曲线 N₀(1/2)^(t/T½)；半衰期只由原子核内部结构决定，与温度、压强、电场、是否形成化合物等外界条件无关。',
  '三种射线穿透能力 γ > β > α，电离能力 α > β > γ：α 射线（⁴₂He 核流，+2e）一张纸就挡住；β 射线（高速电子流，−e）穿纸但被 3 mm 铝板挡住；γ 射线（高能光子，不带电）穿纸穿铝，只有几厘米厚铅板才明显减弱 —— 据此可用纸、铝板、铅板鉴别射线并做辐射屏蔽。',
]

/* ============================================================
 * 演示状态（纯函数）
 * ============================================================ */
const STEP1_TH = [0.3, 2.3, 4.3, 6.0] // 步骤②四个阶段（t = 0、T½、2T½、3T½）的出现时刻
const STEP2_COND_TH = [0.4, 2.2, 4.0, 5.6] // 步骤③四个外在条件的出现时刻
const STEP3_START = [0.4, 1.3, 2.2] // 步骤④α/β/γ 射线出发时刻
const STEP3_PD = 2.0 // 步骤④每条射线飞行用时

function demoState(step, t, run) {
  const dur = DUR[step] || 0
  const tt = Math.min(t, dur)
  const done = dur > 0 && t >= dur
  const st = { step, time: tt, running: run && !done, done }
  if (step === 0) {
    const tD = (tt / dur) * TA
    st.tD = tD
    st.rem = countRemaining(S0, tD)
    st.decayed = N0_DEFAULT - st.rem
    st.tHalfMeas = T1_MEAS
  } else if (step === 1) {
    st.stage = STEP1_TH.filter(th => tt >= th).length
    st.fillK = st.stage >= 2 ? clamp01((tt - STEP1_TH[st.stage - 1]) / 0.85) : st.stage === 1 ? 1 : 0
  } else if (step === 2) {
    st.tPhys = (tt / dur) * 30
    st.conds = STEP2_COND_TH.filter(th => tt >= th).length
  } else {
    st.beams = STEP3_START.map(s0 => clamp01((tt - s0) / STEP3_PD))
    st.stage = STEP3_START.filter(s0 => tt >= s0).length
  }
  return st
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done && st.time === 0) return '放射性样品中的原子核自发衰变，每个核放出 α 或 β 粒子（常伴随 γ 射线）。它们按什么规律减少？点「▶ 演示」'
    if (st.running) return `计时 t = ${st.tD.toFixed(1)} s（慢动示意）：剩余 ${st.rem} / 200 个核，已衰变 ${st.decayed} 个 —— 哪个核先衰变不可预测，但剩余数按指数规律减少`
    return `结论：N(t) = N₀·(1/2)^(t/T½)，示意 T½ = 10 s：t = 10 s 剩一半、20 s 剩 1/4、25 s 剩 ${st.rem} 个 —— 单个核衰变随机，大量核服从统计规律`
  }
  if (step === 1) {
    if (st.stage === 0) return '半衰期（T½）是剩余原子核数减为一半所用的时间。N₀ = 200：过 1 个、2 个、3 个 T½ 后各剩多少？点「▶ 演示」'
    if (st.stage === 1) return 't = 0：N = 200（N₀）全部未衰变 —— 再过 1 个半衰期 T½ = 10 s，会剩下多少？'
    if (st.stage === 2) return '经过 1 个 T½ = 10 s：剩 100 个（N₀/2）—— 恰好有一半原子核发生衰变'
    if (st.stage === 3) return '经过 2 个 T½ = 20 s：剩 50 个（N₀/4）—— 不是减到 0，也不是直接减半再减半就没：每过 T½ 剩前一刻的一半'
    return '结论：每过 T½ = 10 s 剩余核数减半：N₀ → N₀/2 → N₀/4 → N₀/8；剩一半用时 T½，剩 1/4 用时 2T½（t₂ = 2t₁）'
  }
  if (step === 2) {
    if (!st.running && !st.done && st.time === 0) return 'N₀ 不同的样品，实测 N/N₀–t 曲线差别大吗？半衰期会不会受加热、加压、加电场影响？点「▶ 演示」'
    if (st.conds < 4 || !st.done) return `t = ${st.tPhys.toFixed(1)} s（${(st.tPhys / T_D).toFixed(1)} T½）：N₀ = 100 曲线“台阶”涨落大，N₀ = 400 更平滑；已检验 ${st.conds}/4 个外界条件 → T½ 都不变`
    return '结论：半衰期是大量原子核的统计规律 —— N₀ 越大实测曲线越接近 N₀(1/2)^(t/T½)；它是核自身的性质，与温度、压强、电场、化合都无关'
  }
  if (!st.running && !st.done && st.stage === 0) return '放射源放出的 α、β、γ 三种射线各能穿过什么？用一张纸、3 mm 铝板和 5 cm 铅板来检验。点「▶ 演示」'
  if (st.stage === 1) return 'α 射线（氦核流，+2e）遇到一张纸就被挡住了！穿透能力最弱，但电离能力最强（空气中只走 3–5 cm）'
  if (st.stage === 2) return 'β 射线（高速电子流，−e）穿过了一张纸，但被 3 mm 铝板挡住 —— 穿透能力居中，空气中可达几米'
  return '结论：γ 射线（高能光子，不带电）穿纸、穿铝，只有 5 cm 铅板才明显减弱 —— 穿透能力 γ > β > α，电离能力 α > β > γ'
}

/* ============================================================
 * 墨线工具
 * ============================================================ */
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}
function lbl(ctx, text, x, y, { color = INK, fs = 11, weight = 700, align = 'left', font = FONT } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${font}`
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}
function tag(ctx, x, y, text, { bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9 } = {}) {
  ctx.save()
  ctx.font = `800 ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = bg
  ctx.fill()
  if (stroke) {
    ctx.strokeStyle = stroke
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  ctx.fillStyle = color
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + padX, y + h / 2 + 0.5)
  ctx.restore()
  return w
}
function card(ctx, x, y, w, h, { fill = '#FFFFFF', stroke = '#CFD8DC', lw = 1.3 } = {}) {
  rr(ctx, x, y, w, h, 10)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.strokeStyle = stroke
  ctx.lineWidth = lw
  ctx.stroke()
}
function threeCards(ctx, list) {
  const by = 76
  const bh = 40
  list.forEach((b, i) => {
    const x = -300 + i * 202
    rr(ctx, x, by, 196, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, x + 10, by + 28, { fs: b.fs || 7.6, weight: 600, color: '#546E7A' })
  })
}
function chipTxt(ctx, text, x, y, { fs = 7.2, color = INK, bg = 'rgba(255,255,255,0.94)', weight = 800, padX = 6 } = {}) {
  ctx.save()
  ctx.font = `${weight} ${fs}px ${FONT}`
  const w = ctx.measureText(text).width + padX * 2
  rr(ctx, x - w / 2, y - fs * 0.72, w, fs * 1.5, fs * 0.72)
  ctx.fillStyle = bg
  ctx.fill()
  ctx.fillStyle = color
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x, y + 0.4)
  ctx.restore()
}
function hexA(hex, a) {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${a})`
}

/* ============================================================
 * 步骤 ①：放射性衰变（200 个核随机衰变 + N–t 曲线）
 * ============================================================ */
function drawStep0(ctx, st) {
  /* 左卡：200 个原子核网格 */
  card(ctx, -300, -138, 268, 208)
  lbl(ctx, '样品原子核放大示意（N₀ = 200 个）', -288, -124, { fs: 9.8, weight: 800, color: C_BLUE })
  const gx0 = -288
  const gy0 = -110
  const cols = 20
  const rows = 10
  const cw = 244 / cols
  const chh = 154 / rows
  ctx.save()
  for (let i = 0; i < N0_DEFAULT; i++) {
    const c = i % cols
    const rw = Math.floor(i / cols)
    const x = gx0 + (c + 0.5) * cw
    const y = gy0 + (rw + 0.5) * chh
    const ti = S0[i]
    const decayed = ti <= st.tD
    if (decayed) {
      ctx.beginPath()
      ctx.arc(x, y, 4.0, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(120,144,156,0.75)'
      ctx.lineWidth = 1.3
      ctx.stroke()
      const age = st.tD - ti
      if (age >= 0 && age < 0.45) {
        const k = age / 0.45
        ctx.beginPath()
        ctx.arc(x, y, 4.0 + k * 6.5, 0, Math.PI * 2)
        ctx.strokeStyle = `rgba(230,81,0,${0.85 * (1 - k)})`
        ctx.lineWidth = 1.6
        ctx.stroke()
      }
    } else {
      ctx.beginPath()
      ctx.arc(x, y, 4.4, 0, Math.PI * 2)
      ctx.fillStyle = '#1E88E5'
      ctx.fill()
      ctx.strokeStyle = 'rgba(13,71,161,0.55)'
      ctx.lineWidth = 0.7
      ctx.stroke()
    }
  }
  ctx.restore()
  // 图例（y = 51）
  ctx.save()
  ctx.beginPath()
  ctx.arc(-283, 51, 4.0, 0, Math.PI * 2)
  ctx.fillStyle = '#1E88E5'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(-227, 51, 4.0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(120,144,156,0.9)'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '未衰变', -274, 51, { fs: 7.4, color: '#546E7A', weight: 700 })
  lbl(ctx, '已衰变（放出 α/β/γ 射线）', -217, 51, { fs: 7.4, color: '#546E7A', weight: 700 })
  // 实时读数（y = 62）
  lbl(ctx, `剩余 N = ${st.rem} / 200　已衰变 ${st.decayed} 个　t = ${st.tD.toFixed(1)} s`, -288, 62, { fs: 8.4, color: INK, weight: 800 })

  /* 右卡：N–t 曲线 */
  card(ctx, -24, -138, 324, 208)
  lbl(ctx, 'N–t 曲线：N(t) = N₀·(1/2)^(t/T½)', -12, -124, { fs: 9.8, weight: 800, color: C_PURPLE })
  const B = { x0: -6, x1: 288, y0: -102, y1: 42 }
  const X = t => B.x0 + (Math.min(Math.max(t, 0), TA) / TA) * (B.x1 - B.x0)
  const Y = n => B.y1 - (Math.max(0, Math.min(200, n)) / 200) * (B.y1 - B.y0)
  // 网格线
  ctx.save()
  ctx.lineWidth = 0.9
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(142,36,170,0.35)'
  ctx.beginPath()
  ctx.moveTo(B.x0, Y(100))
  ctx.lineTo(B.x1, Y(100))
  ctx.stroke()
  ctx.strokeStyle = 'rgba(230,81,0,0.32)'
  ctx.beginPath()
  ctx.moveTo(B.x0, Y(50))
  ctx.lineTo(B.x1, Y(50))
  ctx.stroke()
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(120,144,156,0.7)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  // 纵轴刻度
  lbl(ctx, '200', B.x0 - 5, B.y0, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '100', B.x0 - 5, Y(100), { fs: 6.6, color: C_PURPLE, align: 'right', weight: 700 })
  lbl(ctx, '50', B.x0 - 5, Y(50), { fs: 6.6, color: C_ORANGE, align: 'right', weight: 700 })
  lbl(ctx, '0', B.x0 - 5, B.y1, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  // 横轴刻度
  lbl(ctx, '0', B.x0, B.y1 + 9, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, '10', X(10), B.y1 + 9, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, '20', X(20), B.y1 + 9, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, 't/s', B.x1, B.y1 + 9, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  // T½ = 10 s 竖虚线
  ctx.save()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(142,36,170,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(X(10), B.y0)
  ctx.lineTo(X(10), B.y1)
  ctx.stroke()
  ctx.restore()
  chipTxt(ctx, 'T½ = 10 s', X(10), B.y0 + 5, { fs: 6.8, color: C_PURPLE, bg: '#F3E5F5', padX: 4 })
  // 理论曲线（虚线）
  const th = theoryCurve(200, T_D, TA, 50)
  ctx.save()
  ctx.strokeStyle = '#6A1B9A'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  th.forEach((p, i) => {
    const x = X(p.t)
    const y = Y(p.N)
    if (i === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.stroke()
  ctx.restore()
  // 实测阶梯曲线
  if (st.tD > 0) {
    ctx.save()
    ctx.strokeStyle = C_BLUE
    ctx.lineWidth = 1.7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    let cnt = 0
    ctx.moveTo(X(0), Y(200))
    for (let i = 0; i < S0.length; i++) {
      const ti = S0[i]
      if (ti > st.tD) break
      ctx.lineTo(X(ti), Y(200 - i))
      ctx.lineTo(X(ti), Y(200 - i - 1))
      cnt = i + 1
    }
    ctx.lineTo(X(st.tD), Y(200 - cnt))
    ctx.stroke()
    ctx.restore()
  }
  // 当前点
  ctx.save()
  ctx.beginPath()
  ctx.arc(X(st.tD), Y(st.rem), 3.4, 0, Math.PI * 2)
  ctx.fillStyle = st.running ? '#E65100' : '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = '#FFFFFF'
  ctx.lineWidth = 1.3
  ctx.stroke()
  ctx.restore()
  // 实测剩一半标记 t₁
  if (st.tD >= T1_MEAS) {
    const mx = X(T1_MEAS)
    const my = Y(100)
    ctx.save()
    ctx.beginPath()
    ctx.arc(mx, my, 4.0, 0, Math.PI * 2)
    ctx.fillStyle = '#FFF3E0'
    ctx.fill()
    ctx.strokeStyle = C_ORANGE
    ctx.lineWidth = 1.7
    ctx.stroke()
    ctx.restore()
    chipTxt(ctx, `t₁ ≈ ${T1_MEAS.toFixed(1)} s`, mx - 38, my - 13, { fs: 6.8, color: C_ORANGE, bg: '#FFF8F0', padX: 4 })
  }
  // 说明
  lbl(ctx, '┄ 理论 N₀(1/2)^(t/T½)　— 200 个核实测（慢动示意，T½ = 10 s）', -12, 62, { fs: 7.4, color: '#546E7A', weight: 600 })

  threeCards(ctx, [
    { title: '① 衰变是随机事件', t1: '单个核何时衰变不可预测（放出 α/β/γ）', color: C_BLUE },
    { title: '② 剩余数按指数减少', t1: 'N(t) = N₀·(1/2)^(t/T½)，示意 T½ = 10 s', color: C_PURPLE },
    { title: '③ 实测接近理论', t1: `200 个核：t₁ ≈ ${T1_MEAS.toFixed(1)} s（有统计涨落）`, color: C_ORANGE },
  ])
}

/* ============================================================
 * 步骤 ②：半衰期（每过 T½ 剩一半）
 * ============================================================ */
const S1_FRAC = [1, 0.5, 0.25, 0.125]
const S1_LABEL = ['t = 0', 'T½', '2T½', '3T½']
const S1_REST = ['200', '100 = N₀/2', '50 = N₀/4', '25 = N₀/8']
const S1_COL = [C_BLUE, C_PURPLE, C_ORANGE, C_TEAL]

function drawStep1(ctx, st) {
  /* 左卡：剩余核数长条 */
  card(ctx, -300, -138, 300, 208)
  lbl(ctx, '半衰期：每过 T½ 剩一半（N₀ = 200）', -288, -124, { fs: 9.8, weight: 800, color: C_PURPLE })
  const barX = -244
  const barW = 150
  const bh = 15
  const ys = [-94, -52, -10, 32]
  for (let i = 0; i < 4; i++) {
    if (st.stage < i + 1) continue
    const y = ys[i]
    const prevF = i === 0 ? 1 : S1_FRAC[i - 1]
    const curF = i === 0 ? 1 : prevF + (S1_FRAC[i] - prevF) * (st.stage === i + 1 ? st.fillK : 1)
    // 时间标签
    lbl(ctx, S1_LABEL[i], -290, y + bh / 2, { fs: 8.8, color: i === 0 ? INK : S1_COL[i], weight: 800 })
    // 轨道
    rr(ctx, barX, y, barW, bh, 5)
    ctx.fillStyle = '#EEF2F6'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1
    ctx.stroke()
    // 填充
    if (curF > 0.004) {
      rr(ctx, barX, y, Math.max(6, barW * curF), bh, 5)
      ctx.fillStyle = S1_COL[i]
      ctx.fill()
    }
    // 半长刻度线
    ctx.save()
    ctx.strokeStyle = 'rgba(84,110,122,0.55)'
    ctx.lineWidth = 1
    ctx.setLineDash([2.5, 2.5])
    ctx.beginPath()
    ctx.moveTo(barX + barW / 2, y - 3)
    ctx.lineTo(barX + barW / 2, y + bh + 3)
    ctx.stroke()
    ctx.restore()
    // 右侧读数
    lbl(ctx, S1_REST[i], -86, y + bh / 2, { fs: 8.6, color: S1_COL[i], weight: 800 })
  }
  lbl(ctx, '每过 1 个 T½，剩余的核数减半（不是“减一半就没有了”）', -288, 59, { fs: 7.6, color: '#546E7A', weight: 600 })

  /* 右卡：N–t 阶梯图 */
  card(ctx, -24, -138, 324, 208)
  lbl(ctx, 'N–t 图：每过 T½，N 减为一半', -12, -124, { fs: 9.8, weight: 800, color: C_PURPLE })
  const B = { x0: -6, x1: 288, y0: -102, y1: 42 }
  const xs = [0, 10, 20, 30]
  const fr = [200, 100, 50, 25]
  const X = t => B.x0 + (t / 30) * (B.x1 - B.x0)
  const Y = n => B.y1 - (n / 200) * (B.y1 - B.y0)
  // 网格
  ctx.save()
  ctx.lineWidth = 0.9
  ctx.setLineDash([3, 3])
  for (const [n, col] of [[100, 'rgba(142,36,170,0.32)'], [50, 'rgba(230,81,0,0.30)'], [25, 'rgba(0,131,143,0.30)']]) {
    ctx.strokeStyle = col
    ctx.beginPath()
    ctx.moveTo(B.x0, Y(n))
    ctx.lineTo(B.x1, Y(n))
    ctx.stroke()
  }
  ctx.setLineDash([])
  ctx.strokeStyle = 'rgba(120,144,156,0.7)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '200', B.x0 - 5, B.y0, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '100', B.x0 - 5, Y(100), { fs: 6.6, color: C_PURPLE, align: 'right', weight: 700 })
  lbl(ctx, '50', B.x0 - 5, Y(50), { fs: 6.6, color: C_ORANGE, align: 'right', weight: 700 })
  lbl(ctx, '25', B.x0 - 5, Y(25), { fs: 6.6, color: C_TEAL, align: 'right', weight: 700 })
  lbl(ctx, '0', B.x0 - 5, B.y1, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '0', B.x0, B.y1 + 9, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, 'T½', X(10), B.y1 + 9, { fs: 6.8, color: C_PURPLE, align: 'center', weight: 800 })
  lbl(ctx, '2T½', X(20), B.y1 + 9, { fs: 6.8, color: C_ORANGE, align: 'center', weight: 800 })
  lbl(ctx, '3T½', X(30), B.y1 + 9, { fs: 6.8, color: C_TEAL, align: 'right', weight: 800 })
  // 竖直辅助线
  if (st.stage >= 2) {
    ctx.save()
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1
    const vlines = [[1, C_PURPLE], [2, C_ORANGE], [3, C_TEAL]]
    for (const [j, col] of vlines) {
      if (st.stage < j + 1) continue
      ctx.strokeStyle = hexA(col, 0.45)
      ctx.beginPath()
      ctx.moveTo(xs[j], B.y0)
      ctx.lineTo(xs[j], B.y1)
      ctx.stroke()
    }
    ctx.restore()
  }
  // 阶梯线
  ctx.save()
  ctx.strokeStyle = C_PURPLE
  ctx.lineWidth = 2.4
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(X(0), Y(200))
  const completed = Math.max(0, st.stage - 2)
  for (let j = 1; j <= Math.min(completed, 3); j++) {
    ctx.lineTo(X(xs[j]), Y(fr[j - 1]))
    ctx.lineTo(X(xs[j]), Y(fr[j]))
  }
  if (st.stage >= 2) {
    const j = Math.min(st.stage - 1, 3)
    const val = fr[j - 1] + (fr[j] - fr[j - 1]) * st.fillK
    ctx.lineTo(X(xs[j]), Y(fr[j - 1]))
    ctx.lineTo(X(xs[j]), Y(val))
    if (st.fillK >= 1) ctx.lineTo(X(xs[j]) + 6, Y(fr[j]))
  }
  ctx.stroke()
  ctx.restore()
  // 关键点与标签
  const marks = [
    { stage: 1, x: 0, n: 200, label: 'N₀ = 200', col: C_BLUE, dx: 10, dy: 11, anchor: 'left' },
    { stage: 2, x: 10, n: 100, label: '剩 N₀/2', col: C_PURPLE, dx: 10, dy: -10, anchor: 'left' },
    { stage: 3, x: 20, n: 50, label: '剩 N₀/4', col: C_ORANGE, dx: 10, dy: -10, anchor: 'left' },
    { stage: 4, x: 30, n: 25, label: '剩 N₀/8', col: C_TEAL, dx: -10, dy: -20, anchor: 'right' },
  ]
  for (const m of marks) {
    if (st.stage < m.stage) continue
    if (m.stage >= 2 && st.stage === m.stage && st.fillK < 0.96) continue
    const px = X(m.x)
    const py = Y(m.n)
    ctx.save()
    ctx.beginPath()
    ctx.arc(px, py, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = m.col
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
    lbl(ctx, m.label, px + m.dx, py + m.dy, { fs: 8.0, color: m.col, weight: 800, align: m.anchor })
  }
  lbl(ctx, 'T½ = 10 s（慢动示意）：剩一半用 10 s，剩 1/4 用 20 s', -12, 62, { fs: 7.6, color: '#546E7A', weight: 600 })

  threeCards(ctx, [
    { title: '① 半衰期 T½', t1: '剩余核数减为一半所用的时间', color: C_PURPLE },
    { title: '② 每过 T½ 剩一半', t1: 'N₀ → N₀/2 → N₀/4 → N₀/8 …', color: C_BLUE },
    { title: '③ 剩 1/4 用时 2T½', t1: 't₂ = 2t₁；从任意时刻起都成立', color: C_ORANGE },
  ])
}

/* ============================================================
 * 步骤 ③：统计规律（不同 N₀ 的归一化曲线 + 外界条件无关）
 * ============================================================ */
const S2_COND = ['🔥 升温加热', '❄ 低温冷却', '⚡ 加电场 / 加压', '🧪 制成化合物']

function drawStep2(ctx, st) {
  /* 左卡：归一化曲线 */
  card(ctx, -300, -138, 268, 208)
  lbl(ctx, '不同 N₀ 的归一化实测曲线', -288, -124, { fs: 9.8, weight: 800, color: C_BLUE })
  const B = { x0: -286, x1: -58, y0: -104, y1: 38 }
  const X = t => B.x0 + (t / 30) * (B.x1 - B.x0)
  const Y = f => B.y1 - f * (B.y1 - B.y0)
  // 图例（y = −111）
  const leg = [['━ 100', '#FB8C00'], ['━ 200', '#8E24AA'], ['━ 400', '#1E88E5'], ['┄ 理论', '#37474F']]
  leg.forEach(([t, col], i) => lbl(ctx, t, -286 + i * 44, -111, { fs: 7.0, color: col, weight: 800 }))
  // 坐标轴
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.7)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(B.x0, B.y0 - 2)
  ctx.lineTo(B.x0, B.y1)
  ctx.lineTo(B.x1, B.y1)
  ctx.stroke()
  ctx.setLineDash([3, 3])
  ctx.strokeStyle = 'rgba(120,144,156,0.45)'
  ctx.beginPath()
  ctx.moveTo(B.x0, Y(0.5))
  ctx.lineTo(B.x1, Y(0.5))
  ctx.stroke()
  ctx.restore()
  lbl(ctx, '1.0', B.x0 - 4, B.y0, { fs: 6.4, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '0.5', B.x0 - 4, Y(0.5), { fs: 6.4, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '0', B.x0 - 4, B.y1, { fs: 6.4, color: '#546E7A', align: 'right', weight: 700 })
  lbl(ctx, '0', B.x0, B.y1 + 8, { fs: 6.4, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, 'T½', X(10), B.y1 + 8, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, '2T½', X(20), B.y1 + 8, { fs: 6.6, color: '#546E7A', align: 'center', weight: 700 })
  lbl(ctx, '3T½', B.x1, B.y1 + 8, { fs: 6.6, color: '#546E7A', align: 'right', weight: 700 })
  // 理论虚线 0.5^(t/T)
  ctx.save()
  ctx.strokeStyle = '#37474F'
  ctx.lineWidth = 1.5
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  for (let k = 0; k <= 60; k++) {
    const t = (k / 60) * 30
    const f = Math.pow(0.5, t / T_D)
    const x = X(t)
    const y = Y(f)
    if (k === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
  // 三条实测曲线
  const kEnd = Math.min(GRID_N - 1, Math.floor(st.tPhys / GRID_DT))
  const curves = [
    { g: G100, n0: 100, col: '#FB8C00', lw: 1.3 },
    { g: G200, n0: 200, col: '#8E24AA', lw: 1.3 },
    { g: G400, n0: 400, col: '#1E88E5', lw: 1.6 },
  ]
  for (const c of curves) {
    ctx.save()
    ctx.strokeStyle = c.col
    ctx.lineWidth = c.lw
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let k = 0; k <= kEnd; k++) {
      const t = k * GRID_DT
      const frac = (c.n0 - c.g[k]) / c.n0
      const x = X(t)
      const y = Y(frac)
      if (k === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
    ctx.restore()
  }
  lbl(ctx, 'N₀ 越小，曲线越“粗糙”（统计涨落大）', -288, 61, { fs: 7.6, color: '#546E7A', weight: 600 })

  /* 右卡：半衰期与外界条件无关 */
  card(ctx, -24, -138, 324, 208)
  lbl(ctx, '统计规律：半衰期与外界条件无关', -12, -124, { fs: 9.8, weight: 800, color: C_PURPLE })
  // 中心原子核
  const cx = 133
  const cy = -40
  ctx.save()
  ctx.setLineDash([3.5, 3])
  ctx.strokeStyle = 'rgba(198,40,40,0.55)'
  ctx.lineWidth = 1.3
  ctx.beginPath()
  ctx.arc(cx, cy, 24, 0, Math.PI * 2)
  ctx.stroke()
  ctx.restore()
  ctx.save()
  const ng = ctx.createRadialGradient(cx, cy, 1, cx, cy, 22)
  ng.addColorStop(0, 'rgba(198,40,40,0.28)')
  ng.addColorStop(1, 'rgba(198,40,40,0)')
  ctx.fillStyle = ng
  ctx.beginPath()
  ctx.arc(cx, cy, 22, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  const nucleons = [[-4, -3, '#E53935'], [3, -4, '#90A4AE'], [4, 3, '#E53935'], [-3, 4, '#90A4AE'], [0, 0, '#E53935']]
  for (const [dx, dy, col] of nucleons) {
    ctx.save()
    ctx.beginPath()
    ctx.arc(cx + dx, cy + dy, 4.0, 0, Math.PI * 2)
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 0.9
    ctx.stroke()
    ctx.restore()
  }
  lbl(ctx, '半衰期由核本身决定', cx, -8, { fs: 7.4, color: INK, weight: 800, align: 'center' })
  // 四个条件盒
  const boxes = [
    { x: -14, y: -112, w: 118, h: 30 },
    { x: 166, y: -112, w: 118, h: 30 },
    { x: -14, y: 2, w: 118, h: 30 },
    { x: 166, y: 2, w: 118, h: 30 },
  ]
  boxes.forEach((b, i) => {
    if (st.conds > i) {
      rr(ctx, b.x, b.y, b.w, b.h, 7)
      ctx.fillStyle = '#F6FBF6'
      ctx.fill()
      ctx.strokeStyle = '#A5D6A7'
      ctx.lineWidth = 1.2
      ctx.stroke()
      lbl(ctx, S2_COND[i], b.x + 8, b.y + 10, { fs: 8.0, color: INK, weight: 800 })
      lbl(ctx, '半衰期 T½ 不变 ✓', b.x + 8, b.y + 22, { fs: 7.8, color: C_GREEN, weight: 800 })
    } else {
      ctx.save()
      rr(ctx, b.x, b.y, b.w, b.h, 7)
      ctx.fillStyle = 'rgba(248,250,252,0.9)'
      ctx.fill()
      ctx.setLineDash([3.5, 3])
      ctx.strokeStyle = 'rgba(144,164,174,0.75)'
      ctx.lineWidth = 1.1
      ctx.stroke()
      ctx.restore()
      lbl(ctx, '待检验…', b.x + b.w / 2, b.y + b.h / 2, { fs: 7.6, color: '#90A4AE', align: 'center', weight: 700 })
    }
  })
  lbl(ctx, '升温、降温、加压、加电场、化合 —— 半衰期 T½ 都不变！', -12, 46, { fs: 7.6, color: '#37474F', weight: 700 })
  lbl(ctx, '半衰期是大量原子核的统计规律；单个核何时衰变不可预测。', -12, 58, { fs: 7.6, color: '#546E7A', weight: 600 })

  threeCards(ctx, [
    { title: '① 统计规律', t1: 'N₀ 越大曲线越平滑，接近 N₀(1/2)^(t/T½)', color: C_BLUE },
    { title: '② 仅在大量核时成立', t1: '单个/少数核衰变不可预测，无“半衰期”', color: C_PURPLE, fs: 7.0 },
    { title: '③ 与外界条件无关', t1: '温度、压强、电场、化合 → T½ 不变', color: C_ORANGE },
  ])
}

/* ============================================================
 * 步骤 ④：三种射线穿透对比（α / β / γ × 纸 / 铝板 / 铅板）
 * ============================================================ */
const S3_ROWS = [
  { key: 'alpha', y: -76, col: RAY_TYPES.alpha.color, label: 'α 射线', sub: '⁴₂He 核流', stopX: -174, endX: -174, title: '穿透最弱：一张纸就挡住', desc: '空气中射程仅 3–5 cm；电离最强' },
  { key: 'beta', y: -26, col: RAY_TYPES.beta.color, label: 'β 射线', sub: '高速电子流', stopX: -78, endX: -78, title: '穿透中等：穿纸，铝板挡住', desc: '空气中可达几米；电离较强' },
  { key: 'gamma', y: 24, col: RAY_TYPES.gamma.color, label: 'γ 射线', sub: '高能光子流', stopX: 33, endX: 56, title: '穿透最强：穿纸穿铝，铅板才减弱', desc: '高能光子，传播很远；电离最弱' },
]
const S3_START_X = -216
const S3_PAPER_X = -174
const S3_AL_X = -78
const S3_LEAD_X0 = 19
const S3_LEAD_X1 = 33

function drawStep3(ctx, st) {
  card(ctx, -300, -138, 600, 208)
  lbl(ctx, '三种射线穿透能力对比（放射源 → 纸 → 铝板 → 铅板 → 计数管）', -288, -125, { fs: 9.8, weight: 800, color: C_PURPLE })
  // 表头
  lbl(ctx, '射线', -294, -106, { fs: 8.2, color: INK, weight: 800 })
  lbl(ctx, '一张纸 ≈0.1 mm', -170, -106, { fs: 7.6, color: '#8D6E00', weight: 800, align: 'center' })
  lbl(ctx, '3 mm 铝板', -74, -106, { fs: 7.8, color: '#455A64', weight: 800, align: 'center' })
  lbl(ctx, '5 cm 铅板', 26, -106, { fs: 7.8, color: '#37474F', weight: 800, align: 'center' })
  lbl(ctx, '穿透结果', 64, -106, { fs: 8.2, color: INK, weight: 800 })
  ctx.save()
  ctx.strokeStyle = 'rgba(144,164,174,0.45)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(-290, -97)
  ctx.lineTo(290, -97)
  ctx.stroke()
  ctx.restore()

  S3_ROWS.forEach((row, i) => {
    const y = row.y
    // 行标签
    lbl(ctx, row.label, -294, y - 5, { fs: 9.2, color: row.col, weight: 800 })
    lbl(ctx, row.sub, -294, y + 7, { fs: 6.6, color: '#546E7A', weight: 700 })
    // 放射源
    ctx.save()
    const sg = ctx.createRadialGradient(-228, y, 1, -228, y, 13)
    sg.addColorStop(0, hexA(row.col, 0.45))
    sg.addColorStop(1, hexA(row.col, 0))
    ctx.fillStyle = sg
    ctx.beginPath()
    ctx.arc(-228, y, 13, 0, Math.PI * 2)
    ctx.fill()
    ctx.beginPath()
    ctx.arc(-228, y, 6.2, 0, Math.PI * 2)
    ctx.fillStyle = row.col
    ctx.fill()
    ctx.strokeStyle = '#FFFFFF'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.restore()
    // 吸收片
    rr(ctx, S3_PAPER_X - 2, y - 15, 4, 30, 1.2)
    ctx.fillStyle = '#FFF3C4'
    ctx.fill()
    ctx.strokeStyle = '#C9B265'
    ctx.lineWidth = 0.9
    ctx.stroke()
    const ag = ctx.createLinearGradient(S3_AL_X - 4, 0, S3_AL_X + 4, 0)
    ag.addColorStop(0, '#ECEFF1')
    ag.addColorStop(0.5, '#B0BEC5')
    ag.addColorStop(1, '#607D8B')
    rr(ctx, S3_AL_X - 4, y - 15, 8, 30, 1.5)
    ctx.fillStyle = ag
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 0.9
    ctx.stroke()
    const lg = ctx.createLinearGradient(S3_LEAD_X0, 0, S3_LEAD_X1, 0)
    lg.addColorStop(0, '#546E7A')
    lg.addColorStop(0.5, '#37474F')
    lg.addColorStop(1, '#263238')
    rr(ctx, S3_LEAD_X0, y - 15, S3_LEAD_X1 - S3_LEAD_X0, 30, 2)
    ctx.fillStyle = lg
    ctx.fill()
    ctx.strokeStyle = '#1C262C'
    ctx.lineWidth = 1
    ctx.stroke()

    // 射线束
    const p = st.beams[i]
    if (p > 0) {
      const px = S3_START_X + (row.endX - S3_START_X) * p
      const isGamma = row.key === 'gamma'
      ctx.save()
      ctx.strokeStyle = row.col
      ctx.lineCap = 'round'
      if (isGamma && px > S3_LEAD_X1) {
        // 铅板前：完整光束
        ctx.lineWidth = 2.2
        ctx.shadowColor = row.col
        ctx.shadowBlur = 5
        ctx.beginPath()
        ctx.moveTo(S3_START_X, y)
        ctx.lineTo(S3_LEAD_X0, y)
        ctx.stroke()
        // 铅板后：变细变淡（明显减弱但仍穿透）
        ctx.shadowBlur = 0
        ctx.globalAlpha = 0.38
        ctx.lineWidth = 1.3
        ctx.setLineDash([5, 3])
        ctx.beginPath()
        ctx.moveTo(S3_LEAD_X1, y)
        ctx.lineTo(px, y)
        ctx.stroke()
      } else {
        ctx.lineWidth = 2.2
        ctx.shadowColor = row.col
        ctx.shadowBlur = 5
        ctx.beginPath()
        ctx.moveTo(S3_START_X, y)
        ctx.lineTo(px, y)
        ctx.stroke()
      }
      ctx.restore()
      // 沿光束流动的粒子
      const L = px - S3_START_X
      if (L > 8) {
        const nP = 5
        for (let j = 0; j < nP; j++) {
          let fx = S3_START_X + ((st.time * 95 + j * (L / nP)) % L)
          let al = 1
          if (isGamma && fx > S3_LEAD_X1) al = 0.4
          ctx.save()
          ctx.globalAlpha = al
          if (row.key === 'alpha') {
            ctx.beginPath()
            ctx.arc(fx - 1.6, y - 1.2, 2.3, 0, Math.PI * 2)
            ctx.fillStyle = '#E53935'
            ctx.fill()
            ctx.beginPath()
            ctx.arc(fx + 1.6, y + 1.2, 2.3, 0, Math.PI * 2)
            ctx.fillStyle = '#90A4AE'
            ctx.fill()
          } else if (row.key === 'beta') {
            ctx.beginPath()
            ctx.arc(fx, y, 2.3, 0, Math.PI * 2)
            ctx.fillStyle = '#E3F2FD'
            ctx.fill()
            ctx.strokeStyle = '#1E88E5'
            ctx.lineWidth = 1.3
            ctx.stroke()
          } else {
            ctx.strokeStyle = '#E1BEE7'
            ctx.lineWidth = 1.6
            ctx.beginPath()
            for (let k = 0; k <= 8; k++) {
              const wx = fx - 5 + k * 1.25
              const wy = y + Math.sin((k / 8) * Math.PI * 2) * 2.2
              if (k === 0) ctx.moveTo(wx, wy)
              else ctx.lineTo(wx, wy)
            }
            ctx.stroke()
          }
          ctx.restore()
        }
      }
      // 被挡住：火花 + 标签
      if (p >= 0.985 && !isGamma) {
        ctx.save()
        ctx.strokeStyle = row.col
        ctx.lineWidth = 1.8
        ctx.lineCap = 'round'
        const sx = row.stopX
        for (let a = 0; a < 6; a++) {
          const ang = (a / 6) * Math.PI * 2 + 0.3
          ctx.beginPath()
          ctx.moveTo(sx - Math.cos(ang) * 4, y - Math.sin(ang) * 4)
          ctx.lineTo(sx - Math.cos(ang) * 9, y - Math.sin(ang) * 9)
          ctx.stroke()
        }
        ctx.restore()
        chipTxt(ctx, '被挡住', row.key === 'alpha' ? -146 : -50, y, { fs: 7.2, color: row.col, bg: '#FFFFFF', padX: 5 })
      }
      if (isGamma && px > S3_LEAD_X1 + 4) {
        chipTxt(ctx, '铅板后明显减弱', 26, y - 21, { fs: 6.8, color: row.col, bg: '#F9F2FC', padX: 4 })
      }
    }
    // 穿透结果文字（射线飞完后出现）
    if (p >= 0.9) {
      lbl(ctx, row.title, 64, y - 6, { fs: 8.0, color: row.col, weight: 800 })
      lbl(ctx, row.desc, 64, y + 7, { fs: 7.0, color: '#546E7A', weight: 600 })
    }
  })
  lbl(ctx, '穿透能力：γ > β > α　·　电离能力：α > β > γ　·　α 电离最强却穿不透一张纸', -288, 57, { fs: 7.8, color: '#546E7A', weight: 700 })

  threeCards(ctx, [
    { title: '① α 射线（⁴₂He 核流）', t1: '电离最强 · 穿透最弱：一张纸就挡住', color: C_RED, fs: 7.0 },
    { title: '② β 射线（高速电子）', t1: '电离较强 · 穿透居中：3 mm 铝板挡住', color: C_BLUE, fs: 7.0 },
    { title: '③ γ 射线（高能光子）', t1: '电离最弱 · 穿透最强：5 cm 铅板才减弱', color: C_PURPLE, fs: 7.0 },
  ])
}

/* ============================================================
 * 场景总装
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#F1F7FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  lbl(ctx, '放射性衰变与半衰期模拟 · 实验演示', -300, -177, { color: INK, fs: 15, weight: 800 })
  tag(ctx, -300, -166, STEPS[step].name, { bg: '#E1F5FE', stroke: '#81D4FA', color: '#01579B', fs: 9.8, h: 21 })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  ctx.save()
  ctx.font = `700 10.5px ${FONT}`
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.4, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = `700 ${sumFs}px ${FONT}`
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ============================================================
 * 主组件
 * ============================================================ */
export default function RadioactiveDecayScene() {
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined' && window.innerHeight > window.innerWidth)
  useEffect(() => {
    const onResize = () => setPortrait(window.innerHeight > window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  const initialTab = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('tab') === '2' ? 2 : 1
  const [tab, setTab] = useState(initialTab)
  const [labKey, setLabKey] = useState(0)
  const S = useRef({ tab: initialTab, step: 0, t: 0, run: false })
  const canvasRef = useRef(null)
  const animRef = useRef(0)
  const lastKey = useRef('')
  const [, setTick] = useState(0)
  const bump = () => setTick(x => x + 1)

  useEffect(() => {
    if (tab !== 1) return undefined
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    const R = { W: DESIGN_W, H: DESIGN_H, k: 1 }
    const resize = () => {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      if (!width || !height) return
      const dpr = Math.min(devicePixelRatio || 1, 2)
      canvas.width = width * dpr
      canvas.height = height * dpr
      const k = Math.min(width / DESIGN_W, height / DESIGN_H) || 1
      R.k = k
      ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
      R.W = width / k
      R.H = height / k
    }
    resize()
    window.addEventListener('resize', resize)

    let last = performance.now()
    const loop = now => {
      const dt = Math.min((now - last) / 1000, 0.05)
      last = now
      const s = S.current
      if (s.run) {
        s.t += dt
        const dur = DUR[s.step] || 0
        if (s.t >= dur) s.t = dur
      }
      const st = demoState(s.step, s.t, s.run)
      ctx.save()
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.restore()
      ctx.save()
      ctx.translate(R.W / 2, R.H / 2)
      drawScene(ctx, R, st, s.step)
      ctx.restore()

      // 左右侧栏刷新键（运行态随阶段变化刷新）
      let key
      if (s.step === 0) key = `0|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.decayed}|${st.done ? 1 : 0}`
      else if (s.step === 1) key = `1|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.stage}|${st.fillK >= 1 ? 1 : 0}`
      else if (s.step === 2) key = `2|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.conds}|${st.done ? 1 : 0}`
      else key = `3|${st.done ? 'd' : st.running ? 'r' : 'i'}|${st.stage}|${st.beams.map(b => (b >= 0.9 ? 1 : 0)).join('')}`
      if (key !== lastKey.current) {
        lastKey.current = key
        bump()
      }
      animRef.current = requestAnimationFrame(loop)
    }
    animRef.current = requestAnimationFrame(loop)
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => resize()) : null
    if (ro) ro.observe(canvas)
    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current)
      window.removeEventListener('resize', resize)
      if (ro) ro.disconnect()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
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
      setLabKey(k => k + 1)
      bump()
      return
    }
    chooseStep(0)
  }

  const s = S.current
  const step = s.step
  const st = demoState(step, s.t, s.run)
  const { done, running } = st

  function primaryFn() {
    const cur = S.current
    const d = DUR[cur.step]
    if (!cur.run || cur.t >= d) {
      cur.t = 0
      cur.run = true
    }
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：200 个核随机衰变 → N–t 曲线',
    '▶ 演示：每过 T½ 剩一半：200→100→50→25',
    '▶ 演示：N₀ = 100/200/400 的曲线与外界条件',
    '▶ 演示：α、β、γ 分别能穿过什么？',
  ]
  const PRIMARY_RUN = [
    '正在演示：原子核逐个衰变、曲线下降…',
    '正在演示：过一个 T½ 剩一半…',
    '正在演示：三条归一化曲线 + 改变外界条件…',
    '正在演示：三种射线射向纸、铝板、铅板…',
  ]
  const primaryLabel = !s.run ? PRIMARY_IDLE[step] : done ? '↺ 再演示一次' : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      [compact ? '剩余 N' : '剩余核数 N', `${st.rem} / 200`, C_BLUE],
      ['已衰变', `${st.decayed} 个`, C_ORANGE],
      ['计时 t', `${st.tD.toFixed(1)} s`, C_TEAL],
    ]
    : step === 1
      ? [
        ['阶段', st.stage === 0 ? '待演示' : S1_LABEL[st.stage - 1], C_PURPLE],
        [compact ? '剩核 N' : '剩余核数 N', st.stage === 0 ? '200' : `${[200, 100, 50, 25][st.stage - 1]} 个`, C_BLUE],
        ['占初始比例', st.stage === 0 ? 'N₀' : ['N₀', 'N₀/2', 'N₀/4', 'N₀/8'][st.stage - 1], C_ORANGE],
      ]
      : step === 2
        ? [
          [compact ? '计时 t' : '演示时间 t', `${st.tPhys.toFixed(1)} s`, C_BLUE],
          [compact ? 'N₀ 曲线' : '三条曲线', '100 / 200 / 400', C_PURPLE],
          [compact ? '外界条件' : '外界条件影响', st.conds > 0 ? `${st.conds}/4 项 · 均不变` : '待演示', C_TEAL],
        ]
        : [
          ['α 射线', st.stage >= 1 ? '纸挡住' : '—', C_RED],
          ['β 射线', st.stage >= 2 ? '铝板挡住' : '—', C_BLUE],
          ['γ 射线', st.stage >= 3 ? '铅板才减弱' : '—', C_PURPLE],
        ]

  const footNote = compact
    ? 'T½ = 10 s 为慢动示意 · N = N₀(1/2)^(t/T½) · α ⁴₂He · β 电子 · γ 光子'
    : 'T½ = 10 s 为慢动示意 · N(t) = N₀·(1/2)^(t/T½) · α 射线 = ⁴₂He 核流 · β 射线 = 高速电子流 · γ 射线 = 高能光子'
  const title = '放射性衰变与半衰期模拟'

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
        <NbRadioactiveLab key={labKey} />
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
      <div className="mp-diff" style={{ ...styles.workspace, ...(compact && portrait ? styles.workspaceStack : null) }}>
        <div className="mp-demo" style={{ ...styles.demoPane, ...(compact && portrait ? styles.demoPaneStack : null) }}>
          {compact && (
            <div className="sh-step-rail" style={styles.railRow}>
              {STEPS.map((item, i) => (
                <button
                  key={item.short}
                  type="button"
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
                {primaryLabel}
              </button>
            </div>
          )}
          <div style={styles.canvasWrap}>
            <canvas ref={canvasRef} style={styles.canvasAbs} />
          </div>
        </div>

        <aside className="scene-side" style={{ ...styles.side, ...(compact ? (portrait ? styles.sideStack : styles.sideCompact) : null) }}>
          <div style={styles.sideScroll}>
            <div style={styles.panelHead}>
              <div>
                <div style={styles.panelTitle}>☢ 放射性衰变与半衰期模拟</div>
                <div style={styles.panelSub}>随机衰变 · 半衰期 T½ · 统计规律 · α、β、γ 穿透对比</div>
              </div>
              <span style={styles.badge}>高二基础</span>
            </div>

            {!compact && (
              <div style={styles.stepRow}>
                {STEPS.map((item, i) => (
                  <button key={item.short} type="button" style={i === step ? styles.stepOn : styles.stepBtn} onClick={() => chooseStep(i)}>
                    {item.short}
                  </button>
                ))}
              </div>
            )}

            <div style={{ ...styles.liveCard, ...(compact ? styles.liveCardCompact : null) }}>
              {liveItems.map(([k, v, color]) => (
                <div key={k} style={styles.liveItem}>
                  <span style={compact ? { fontSize: 9 } : null}>{k}</span>
                  <b style={{ color, ...(compact ? { fontSize: v.length > 8 ? 9 : 10, whiteSpace: 'nowrap' } : null) }}>{v}</b>
                </div>
              ))}
            </div>

            {!compact && (
              <>
                <Section title="实验目的" color="#1565C0">{LESSON.purpose}</Section>
                <Section title="实验原理" color="#6A1B9A">{LESSON.principle}</Section>
                <Section title="实验器材" color="#0277BD">{LESSON.apparatus}</Section>
              </>
            )}
            <Section title="操作步骤" color="#2E7D32">
              <ol style={styles.ol}>
                {STEP_GUIDE[step].map((line, i) => <li key={i}>{line}</li>)}
              </ol>
            </Section>
            <Section title="注意事项" color="#C62828">
              <ul style={styles.ul}>
                {STEP_NOTES[step].map((line, i) => <li key={i}>{line}</li>)}
              </ul>
            </Section>
            <Section title="实验结论" color="#E65100"><div>{CONCLUSION[step]}</div></Section>
          </div>

          <div style={styles.sideFooter}>
            <button
              type="button"
              style={{ ...styles.primary, ...(running ? styles.busy : null) }}
              disabled={running}
              onClick={primaryFn}
            >
              {primaryLabel}
            </button>
            <div style={styles.footNote}>{footNote}</div>
          </div>
        </aside>
      </div>
    </SceneShell>
  )
}

function Section({ title, color, children }) {
  return (
    <section style={styles.section}>
      <div style={{ ...styles.sectionTitle, color }}>{title}</div>
      <div style={styles.sectionBody}>{children}</div>
    </section>
  )
}

const styles = {
  workspace: { display: 'flex', width: '100%', height: '100%', minHeight: 0, position: 'relative', background: '#F8FAFC' },
  workspaceStack: { flexDirection: 'column' },
  demoPane: { position: 'relative', flex: '1 1 auto', minWidth: 0, minHeight: 0, padding: 8, boxSizing: 'border-box', display: 'flex', flexDirection: 'column' },
  demoPaneStack: { flex: '0 0 auto', height: '38vh', minHeight: 250 },
  canvasWrap: { position: 'relative', flex: '1 1 auto', minHeight: 0 },
  canvasAbs: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', display: 'block', borderRadius: 12, background: '#F8FAFC', touchAction: 'none' },
  railRow: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 6, flex: '0 0 auto' },
  side: {
    width: 350,
    flex: '0 0 350px',
    minHeight: 0,
    background: '#fff',
    borderLeft: '1px solid #DDE5ED',
    boxShadow: '-6px 0 18px rgba(38,50,56,0.04)',
    display: 'flex',
    flexDirection: 'column',
  },
  sideCompact: { width: 284, flex: '0 0 284px' },
  sideStack: {
    width: '100%',
    flex: '1 1 auto',
    maxHeight: 'none',
    minHeight: 0,
    borderLeft: 'none',
    borderTop: '1px solid #DDE5ED',
    boxShadow: '0 -6px 18px rgba(38,50,56,0.10)',
  },
  sideScroll: { flex: '1 1 auto', minHeight: 0, overflowY: 'auto', padding: '12px 14px 10px', boxSizing: 'border-box' },
  sideFooter: { flex: '0 0 auto', padding: '8px 14px 12px', borderTop: '1px solid #EEF2F6', background: '#fff' },
  panelHead: { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8, marginBottom: 10 },
  panelTitle: { fontSize: 15, fontWeight: 800, color: '#263238' },
  panelSub: { fontSize: 11, color: '#78909C', marginTop: 3 },
  badge: { fontSize: 10, color: '#1565C0', background: '#E3F2FD', borderRadius: 999, padding: '3px 8px', whiteSpace: 'nowrap' },
  stepRow: { display: 'flex', gap: 5, marginBottom: 10, flexWrap: 'wrap' },
  stepBtn: { flex: '1 1 21%', border: '1px solid #CFD8DC', background: '#FAFCFE', color: '#546E7A', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, cursor: 'pointer', whiteSpace: 'nowrap' },
  stepOn: { flex: '1 1 21%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 7, padding: '7px 2px', fontSize: 10.2, fontWeight: 700, cursor: 'pointer', whiteSpace: 'nowrap' },
  section: { borderTop: '1px solid #EEF2F6', padding: '6px 0 5px' },
  sectionTitle: { fontSize: 11, fontWeight: 800, letterSpacing: 0.4, marginBottom: 4 },
  sectionBody: { fontSize: 11.5, lineHeight: 1.65, color: '#455A64' },
  ol: { margin: 0, paddingLeft: 17 },
  ul: { margin: 0, paddingLeft: 16 },
  liveCard: { display: 'grid', gridTemplateColumns: '1fr 1fr 1.1fr', gap: 6, background: '#F8FAFC', border: '1px solid #E3EAF2', borderRadius: 8, padding: '7px 9px', marginTop: 4 },
  liveCardCompact: { gridTemplateColumns: '1fr 1fr 1.05fr' },
  liveItem: { display: 'flex', flexDirection: 'column', gap: 2, fontSize: 10, color: '#78909C', minWidth: 0 },
  railBtn: { border: '1px solid #CFD8DC', background: 'rgba(255,255,255,0.92)', color: '#546E7A', borderRadius: 999, padding: '5px 10px', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 1px 4px rgba(38,50,56,0.08)' },
  railOn: { border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', fontWeight: 700 },
  railGo: { border: '1px solid #FB8C00', background: 'rgba(255,243,224,0.95)', color: '#E65100', fontWeight: 700 },
  primary: { width: '100%', border: '1px solid #FB8C00', background: '#FFF3E0', color: '#E65100', borderRadius: 8, padding: '10px 8px', fontSize: 13, fontWeight: 700, cursor: 'pointer' },
  busy: { opacity: 0.62, cursor: 'default' },
  footNote: { marginTop: 6, fontSize: 10, color: '#90A4AE', textAlign: 'center' },
}