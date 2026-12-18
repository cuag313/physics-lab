import { useEffect, useRef, useState } from 'react'
import SceneShell from '../ui/SceneShell'
import { useCompactUI } from '../utils/compactUI'
import NbSoundStringLab from './NbSoundStringLab'
import { chip } from './brownianRig'
import { createStringTone } from './stringTone'

/**
 * SoundStringScene — 「弦振动与驻波」（高中提高 · 机械波 / 驻波）
 *
 * Tab1 实验演示（墨线手绘，620×380，四步，带同步音效）：
 *   ① 行波与驻波：入射波（→）+ 反射波（←）叠加 → 波节不动、波腹振幅最大；相邻波节间距 = λ/2
 *   ② 驻波条件：两端固定的弦（L = 0.60 m，v = 120 m/s，f₁ = 100 Hz），驱动频率依次取 f₁ / f₂ / f₃ = 100 / 200 / 300 Hz
 *      → 弦上依次出现 1 / 2 / 3 个波腹，要形成驻波必须 f = n·f₁（即 L = n·λ/2）
 *   ③ 控制变量：T、μ 不变，L 0.80 → 0.40 m（减半）→ f₁ 75 → 150 Hz（加倍，f ∝ 1/L）；
 *      L、μ 不变，T 14.4 → 57.6 N（×4）→ v 120 → 240 m/s → f₁ 100 → 200 Hz（加倍，f ∝ √T）
 *   ④ 弦音计测波速：f = 200 Hz、μ = 1.0 g/m、T = 10 N（m = 1.0 kg，g 取 10 N/kg）→ v = 100 m/s；
 *      移动桥码 B 使 L = 0.25 / 0.50 / 0.75 m 时依次出现 n = 1 / 2 / 3 驻波，λ = 2L/n = 0.50 m，v = f·λ = 100 m/s
 *
 * Tab2 自己动手：NbSoundStringLab（弦音计写实实验台，1 cm = 4 px）。
 * 物理口径统一在 soundStringModel.js；音效统一在 stringTone.js。
 */

const DESIGN_W = 620
const DESIGN_H = 380
const FONT = '"Microsoft YaHei", sans-serif'
const MONO = '"Consolas","Courier New",monospace'
const INK = '#2F2A26'

const C_BLUE = '#1565C0'
const C_ORANGE = '#E65100'
const C_RED = '#C62828'
const C_GREEN = '#2E7D32'
const C_TEAL = '#00838F'
const C_PURPLE = '#6A1B9A'

const DUR = [6.2, 7.4, 8.0, 7.4]

const STEPS = [
  { short: '① 行波与驻波', name: '① 行波与驻波：两列相同的波相向叠加，波节不动、波腹振幅最大' },
  { short: '② 驻波条件', name: '② 驻波条件：两端固定的弦，f = n·f₁（L = n·λ/2）时形成稳定驻波' },
  { short: '③ f 与 L、T', name: '③ 控制变量：f ∝ 1/L，f ∝ √T' },
  { short: '④ 弦音计测波速', name: '④ 弦音计：λ = 2L/n，v = f·λ = √(T/μ)' },
]

const STEP_GUIDE = {
  0: [
    '弦上实际传播的是行波：波从一端传到另一端，波形整体向一个方向平移。',
    '当弦两端固定时，波传到端点会被反射回来，形成与入射波振幅、频率相同、传播方向相反的反射波。',
    '两列波叠加：在波节处两列波振动方向始终相反、互相抵消（振幅为 0）；在波腹处振动方向始终相同、振幅最大（2A）。',
    '叠加后波形不再向前平移，只是原地上下来回变化——这就是驻波；相邻两个波节的距离是 λ/2。',
    '结论：驻波是两列振幅、频率相同、相向传播的波叠加形成的；波节始终不动，波腹振幅最大。',
  ],
  1: [
    '现在取一根两端固定的弦：弦长 L = 0.60 m，波速 v = 120 m/s，基频 f₁ = v/(2L) = 100 Hz。',
    '驱动频率取 f₁ = 100 Hz：弦上出现 1 个波腹、2 个波节（含两端），λ = 2L = 1.20 m——这叫基频（1 次谐波）。',
    '驱动频率取 f₂ = 200 Hz：弦上出现 2 个波腹、3 个波节，λ = L = 0.60 m——2 次谐波。',
    '驱动频率取 f₃ = 300 Hz：弦上出现 3 个波腹、4 个波节，λ = 2L/3 = 0.40 m——3 次谐波。',
    '结论：只有驱动频率等于 f₁ 的整数倍时，弦上才能形成稳定驻波：f_n = n·f₁ = n·v/(2L)，即 L = n·λ/2。',
  ],
  2: [
    '控制变量法：先保持张力 T = 14.4 N 和线密度 μ = 1.0 g/m 不变，只把弦长 L 从 0.80 m 减到 0.40 m。',
    '弦长减半：桥码之间的驻波从 1 个波腹变小，基频 f₁ 从 75 Hz 升高到 150 Hz（变为 2 倍）——f₁ ∝ 1/L，听到的音调升高。',
    '再保持 L = 0.60 m、μ 不变，只把张力 T 从 14.4 N 增大到 57.6 N（变为 4 倍）。',
    '波速 v = √(T/μ) 从 120 m/s 增大到 240 m/s；基频 f₁ 从 100 Hz 升高到 200 Hz（变为 2 倍）——f₁ ∝ √T。',
    '结论：弦长越短、张力越大、线密度越小，基频越高。f₁ = (1/2L)·√(T/μ)；波速只由张力和线密度决定，与频率无关。',
  ],
  3: [
    '弦音计：弦的一端固定，跨过两个桥码（A、B 之间为有效弦长 L），另一端跨过滑轮挂砝码。弦张力 T = mg（m = 1.0 kg，g 取 10 N/kg → T = 10 N）。',
    '驱动频率 f = 200 Hz、钢丝线密度 μ = 1.0 g/m；由 v = √(T/μ) 得 v = √(10/0.001) = 100 m/s（理论值）。',
    '移动桥码 B：L = 0.25 m 时出现 1 个波腹（n = 1），λ = 2L/1 = 0.50 m；L = 0.50 m 时出现 2 个波腹（n = 2），λ = 2L/2 = 0.50 m。',
    'L = 0.75 m 时出现 3 个波腹（n = 3），λ = 2L/3 = 0.50 m——三次测得的波长都是 0.50 m。',
    '结论：由 f 和 L、n 算出 λ = 2L/n = 0.50 m，v = f·λ = 200 × 0.50 = 100 m/s，与 √(T/μ) = 100 m/s 一致；反过来也可由 μ = T/v² 求线密度。',
  ],
}

const STEP_NOTES = {
  0: [
    '驻波不是“波停住了”：弦上每个点都在自己的平衡位置附近振动，只是波节不动、波腹振幅最大，波形不向前传播。',
    '波腹振幅是单列波的 2 倍（2A），这是两列波在波腹处振动方向始终相同、叠加加强的结果。',
    '相邻波节（或相邻波腹）间距 = λ/2；两相邻波节之间的弦段叫一个“波环”，每段长 λ/2。',
    '画面为墨线手绘示意，波形以慢动 0.55 Hz 播放，便于观察。',
  ],
  1: [
    '两端固定的弦：两端必为波节，只有 L = n·λ/2（n = 1,2,3…）时，反射波与入射波才能稳定叠加成驻波。',
    '本演示取 L = 0.60 m、v = 120 m/s → f₁ = v/(2L) = 100 Hz；f₂ = 200 Hz；f₃ = 300 Hz（f_n = n·f₁）。',
    '画面按慢动 1.6 Hz 播放；音效为对应频率 100 / 200 / 300 Hz 的近似弦音（含少量 2 次泛音），频率为真实数值。',
    '驱动频率若不是 f₁ 的整数倍，反射波与入射波无法稳定叠加，弦上不会形成清晰的驻波。',
  ],
  2: [
    '控制变量：每组只改变一个量。A 组保持 T = 14.4 N、μ = 1.0 g/m；B 组保持 L = 0.60 m、μ = 1.0 g/m。',
    'A 组：L 0.80 → 0.40 m，f₁ = v/(2L) 从 75 → 150 Hz；右图红点沿 f₁–L 反比曲线移动（f₁ ∝ 1/L）。',
    'B 组：T 14.4 → 57.6 N，v = √(T/μ) 从 120 → 240 m/s，f₁ = v/(2L) 从 100 → 200 Hz；右图蓝点沿 f₁–T 平方根曲线移动（f₁ ∝ √T）。',
    '本演示用的是同一根弦（μ = 1.0 g/m）；若换更细的弦（μ 减小），波速增大、基频升高；换更粗的弦则基频降低。',
    '左图为墨线手绘弦音计示意图（桥码 B 可移动），基频驻波按慢动 1.4 Hz 播放，音效音调随 f₁ 实时变化。',
  ],
  3: [
    '弦音计：有效弦长 L 是两个桥码 A、B 之间的距离；砝码质量 1.0 kg（盘质量忽略），本演示取 g = 10 N/kg，故 T = 10 N。',
    '三次测量的波长：λ = 2L/n = 2×0.25/1 = 0.50 m，2×0.50/2 = 0.50 m，2×0.75/3 = 0.50 m，均为 0.50 m。',
    '波速 v = f·λ = 200 × 0.50 = 100 m/s；理论值 √(T/μ) = √(10 / 0.001) = 100 m/s，两者一致。',
    '若已知 v，也可反推线密度 μ = T/v² = 10/100² = 1.0×10⁻³ kg/m = 1.0 g/m。实际实验应多次测量取平均，并考虑滑轮摩擦、砝码盘质量等误差。',
    '画面为墨线手绘示意，驱动频率 200 Hz 的音效为近似弦音，按慢动 1.6 Hz 播放。',
  ],
}

const CONCLUSION = {
  0: '两列振幅、频率相同、传播方向相反的波（入射波与反射波）叠加形成驻波：波节处两列波始终抵消、振幅为 0，相邻波节间距 = λ/2；波腹处振动始终加强、振幅最大（= 2A）；驻波的波形不向前传播。',
  1: '两端固定的弦形成稳定驻波的条件是 L = n·λ/2（n = 1,2,3…），对应频率 f_n = n·v/(2L) = n·f₁：f₁ = 100 Hz 时 1 个波腹（λ = 1.20 m）；f₂ = 200 Hz 时 2 个波腹（λ = 0.60 m）；f₃ = 300 Hz 时 3 个波腹（λ = 0.40 m）。即驱动频率必须是基频 f₁ 的整数倍。',
  2: '控制变量探究：T、μ 不变时，L 减半（0.80 → 0.40 m），f₁ 由 75 Hz 加倍到 150 Hz（f₁ ∝ 1/L）；L、μ 不变时，T 变为 4 倍（14.4 → 57.6 N），v 加倍（120 → 240 m/s），f₁ 由 100 Hz 加倍到 200 Hz（f₁ ∝ √T）。综上 f₁ = (1/2L)·√(T/μ)：弦越短、张力越大、线密度越小，频率越高。',
  3: '弦音计实验：f = 200 Hz、T = 10 N、μ = 1.0 g/m 时，移动桥码使 L 依次为 0.25 / 0.50 / 0.75 m，分别出现 n = 1 / 2 / 3 的驻波，λ = 2L/n 均为 0.50 m，所以 v = f·λ = 100 m/s，与理论值 √(T/μ) = 100 m/s 一致；由 μ = T/v² 也能反推线密度。',
}

const LESSON = {
  purpose: '驻波是怎样形成的？两端固定的弦形成稳定驻波要满足什么条件？弦振动的基频（固有频率）与弦长、张力、线密度有什么关系？怎样用弦音计测量波长并求波速？',
  principle: '波速：v = √(T/μ)（T 为张力，μ 为线密度）。两端固定的弦形成驻波的条件：L = n·λ/2（n = 1,2,3…），波长 λ_n = 2L/n，频率 f_n = n·v/(2L) = n/(2L)·√(T/μ) = n·f₁；f₁ = v/(2L) 叫基频，f₂、f₃… 叫 2 次、3 次谐波（泛音）。驻波中波节不动、波腹振幅最大（为单列波的 2 倍），相邻波节间距 = λ/2。控制变量：f₁ ∝ 1/L，f₁ ∝ √T，f₁ ∝ 1/√μ。弦音计测波速：由驻波数得 n，量出有效弦长 L → λ = 2L/n → v = f·λ，再与 √(T/μ) 比较。',
  apparatus: '演示：墨线手绘驻波图（入射波、反射波、合成驻波）、弦音计示意图（共鸣箱、桥码 A/B、滑轮与砝码、驱动线圈）、f₁–L 与 f₁–T 图像、数据记录表；动手：弦音计写实实验台（木箱 110×10×8 cm + 0~100 cm 刻度尺 + 可移动桥码 A/B + 滑轮与砝码盘 + 可换三档弦 0.50/1.00/2.00 g/m + 电磁驱动器 20~650 Hz 可调），1 cm = 4 px 写实画法。',
}

const HANDS_ON = {
  task: '点右侧橙色「▶」按钮（或直接点画布上亮着的虚线框），按顺序装好「弦音计 → 滑轮与砝码 → 钢丝弦 → 电磁驱动器」，然后：① 选弦（细钢丝 0.50 / 钢丝 1.00 / 粗铜丝 2.00 g/m）；② 拖动滑块调「弦长 L」（0.20~0.80 m）和「砝码质量 m」（0.5~3.0 kg，T = mg，g 取 10 N/kg）；③ 拖动「驱动频率 f」滑块（20~650 Hz），或点「📶 自动扫频」；④ 点「▶ 开始驱动」——调 f 使弦上出现稳定驻波（f = n·f₁ 时振幅最大、声音最响），自动记一行数据；⑤ 试一试：换弦、改 L、改砝码后 f₁ 怎样变？扫频时依次出现了几阶驻波？记录 f、n、λ 和 f·λ，与 √(T/μ) 比一比。',
  apparatus: '弦音计：共鸣箱 110×10×8 cm（440×40×32 px，木纹箱体 + 顶面 0~100 cm 刻度尺，分度 1 cm）+ 两个可移动三角桥码 A（固定在 15 cm 处）、B（随 L 移动）+ 右端滑轮 Ø6 cm（r = 12 px）+ 砝码盘与槽码（每片 0.5 kg，按 m 显示 1~6 片）+ 左端电磁驱动器（8×6.5 cm，带橙色指示灯）+ 三档弦（细钢丝 0.50 g/m 天蓝 / 钢丝 1.00 g/m 绿 / 粗铜丝 2.00 g/m 橙）。画布内 1 cm = 4 px，全程 1:1。默认：钢丝、m = 1.0 kg（T = 10 N）、L = 0.60 m → v = 100 m/s，f₁ = 83.33 Hz。',
  tips: '按顺序装配（顺序不对会提示；点橙色按钮或直接点画布虚线框都能装）。张力由挂砝码提供：T = mg，本实验取 g = 10 N/kg。弦上驻波条件 f = n·f₁（n = 1~5 阶），f₁ = (1/2L)·√(T/μ)。驱动频率 f 满足 |f − n·f₁|/(n·f₁) ≤ 1.5% 时判为驻波共振（振幅最大、声音最响），稳定 0.45 s 后自动记一行；自动扫频从 0.5·f₁ 扫到 4.3·f₁（8 s），依次记录各阶驻波。画面振幅已放大示意（最大 13 px ≈ 3.25 cm），弦上驻波为慢动示意；弦音音效频率为真实数值，音量随振幅变化，仅作示意。',
}

/* ---------- 小工具 ---------- */
const clamp01 = v => Math.max(0, Math.min(1, v))

/* ---------- 四步演示数据（画布、侧栏、音效共用） ---------- */
const V0 = 120 // Tab1 统一弦波速 v = 120 m/s（μ = 1.0 g/m，T = 14.4 N）
const L0 = 0.6
const ST1 = [
  { n: 1, f: 100, t0: 0.3, t1: 2.5 },
  { n: 2, f: 200, t0: 2.6, t1: 4.8 },
  { n: 3, f: 300, t0: 4.9, t1: 7.4 },
]
const S2 = { A0: 0.4, A1: 3.9, B0: 4.1, B1: 7.6, T0: 14.4, T1: 57.6, LA: 0.8, LB: 0.4 }
const ST3 = [
  { n: 1, L: 0.25, t0: 0.3, t1: 2.4 },
  { n: 2, L: 0.5, t0: 2.6, t1: 4.7 },
  { n: 3, L: 0.75, t0: 4.9, t1: 7.0 },
]
const S3_F = 200

function demoState(step, t, run) {
  const dur = DUR[step]
  const done = run && t >= dur
  const running = run && t < dur
  const tt = run ? Math.min(t, dur) : 0
  const base = {
    step, time: tt, done, running, u: clamp01(tt / dur), events: [],
    hold: { on: false, freq: 220, level: 0 },
  }

  if (step === 0) {
    const events = run ? [{ id: 't0', t: 0.3, kind: 'tick', level: 0.45 }] : []
    return { ...base, events }
  }

  if (step === 1) {
    let cur = -1
    for (let i = 0; i < ST1.length; i++) {
      if (tt >= ST1[i].t0 && tt < ST1[i].t1) { cur = i; break }
    }
    const stage = cur >= 0 ? ST1[cur] : null
    const hold = stage ? { on: true, freq: stage.f, level: 0.24 } : { on: false, freq: 220, level: 0 }
    const events = run ? ST1.map((s, i) => ({ id: `s${i}`, t: s.t0, kind: 'tick', level: 0.45 })) : []
    return { ...base, cur, hold, events }
  }

  if (step === 2) {
    const inA = tt >= S2.A0 && tt < S2.A1
    const inB = tt >= S2.B0 && tt < S2.B1
    const uA = clamp01((tt - S2.A0) / (S2.A1 - S2.A0))
    const uB = clamp01((tt - S2.B0) / (S2.B1 - S2.B0))
    const stage = inA ? 'A' : inB ? 'B' : ''
    const L = inA ? S2.LA + (S2.LB - S2.LA) * uA : L0
    const T = inB ? S2.T0 + (S2.T1 - S2.T0) * uB : S2.T0
    const v = Math.sqrt(T / 0.001)
    const f1 = v / (2 * L)
    const hold = stage ? { on: true, freq: f1, level: 0.24 } : { on: false, freq: 220, level: 0 }
    const events = run ? [
      { id: 'a', t: S2.A0, kind: 'tick', level: 0.45 },
      { id: 'b', t: S2.B0, kind: 'tick', level: 0.45 },
    ] : []
    return { ...base, stage, uA, uB, L, T, v, f1, hold, events }
  }

  /* step 3：弦音计测波长 */
  let cur = -1
  for (let i = 0; i < ST3.length; i++) {
    if (tt >= ST3[i].t0 && tt < ST3[i].t1) { cur = i; break }
  }
  const events = run ? ST3.map((s, i) => ({ id: `s${i}`, t: s.t0, kind: 'tick', level: 0.45 })) : []
  const hold = cur >= 0 ? { on: true, freq: S3_F, level: 0.26 } : { on: false, freq: 220, level: 0 }
  const played = ST3.map(s => tt >= s.t0)
  return { ...base, cur, hold, events, played }
}

function summaryText(step, st) {
  if (step === 0) {
    if (!st.running && !st.done) return '入射波（→）与反射波（←）叠加：哪些点始终不动？哪些点振幅最大？'
    return '叠加成驻波：波节始终不动、波腹振幅最大（2A）；相邻波节间距 = λ/2，波形不向前传播'
  }
  if (step === 1) {
    if (st.cur < 0) return st.done ? '结论：f = n·f₁（即 L = n·λ/2）时形成稳定驻波——1、2、3 次谐波依次有 1、2、3 个波腹' : '点下方按钮：驱动频率依次取 f₁、f₂、f₃，看弦上出现几个波腹'
    const s = ST1[st.cur]
    return `f = f${'₁₂₃'[st.cur]} = ${s.f} Hz：第 ${s.n} 阶谐波，${s.n} 个波腹、${s.n + 1} 个波节，λ = 2L/${s.n} = ${(2 * L0 / s.n).toFixed(2)} m`
  }
  if (step === 2) {
    if (st.stage === 'A') return `A 改变弦长 L：${st.L.toFixed(2)} m（T、μ 不变）→ f₁ = ${st.f1.toFixed(1)} Hz —— L 减半，f₁ 加倍（f₁ ∝ 1/L）`
    if (st.stage === 'B') return `B 改变张力 T：${st.T.toFixed(1)} N（L、μ 不变）→ v = ${st.v.toFixed(0)} m/s，f₁ = ${st.f1.toFixed(1)} Hz —— T 变 4 倍，f₁ 加倍（f₁ ∝ √T）`
    if (st.done) return 'f₁ = (1/2L)·√(T/μ)：弦长减半（T、μ 不变）f₁ 加倍；张力变 4 倍（L、μ 不变）f₁ 也加倍'
    return '点下方按钮：先只改变弦长 L（0.80 → 0.40 m），再只改变张力 T（14.4 → 57.6 N）'
  }
  if (st.cur >= 0) {
    const s = ST3[st.cur]
    const lam = (2 * s.L) / s.n
    return `L = ${s.L.toFixed(2)} m、n = ${s.n}：λ = 2L/n = ${lam.toFixed(2)} m → v = f·λ = 200 × ${lam.toFixed(2)} = ${(S3_F * lam).toFixed(0)} m/s`
  }
  if (st.done) return '三次测得 λ 都是 0.50 m：v = f·λ = 100 m/s，与 √(T/μ) = √(10/0.001) = 100 m/s 一致'
  return '点下方按钮：音叉驱动 f = 200 Hz，移动桥码 B（L = 0.25 / 0.50 / 0.75 m）找驻波，测波长'
}

/* ---------- 画布小工具 ---------- */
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
function tag(ctx, x, y, text, {
  bg = '#FFF8E7', stroke = '#E6C37A', color = '#8A5A00', fs = 10.5, h = 21, padX = 9,
} = {}) {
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
/** 括号线（带两端小竖线） */
function bracket(ctx, x1, x2, y, { color = '#546E7A', lw = 1.2, tick = 4 } = {}) {
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = lw
  ctx.beginPath()
  ctx.moveTo(x1, y - tick)
  ctx.lineTo(x1, y)
  ctx.lineTo(x2, y)
  ctx.lineTo(x2, y - tick)
  ctx.stroke()
  ctx.restore()
}

/* ============================================================
 * 步骤 ① 行波与驻波
 * ============================================================ */
function drawStep0(ctx, st) {
  const TOP = -132
  card(ctx, -300, TOP, 600, 200)
  lbl(ctx, '入射波 + 反射波（振幅、频率相同，相向传播）叠加 → 驻波', -289, TOP + 15, { fs: 9.2, weight: 800, color: '#37474F' })

  const t = st.time
  const om = 2 * Math.PI * 0.55
  const A_M = 11

  /* 两列行波 */
  const miniDefs = [
    { x: -290, title: '入射波（行波：向右传播 →）', color: C_BLUE, dir: 1 },
    { x: 10, title: '反射波（行波：向左传播 ←）', color: C_TEAL, dir: -1 },
  ]
  miniDefs.forEach(d => {
    const y = TOP + 26
    const w = 280
    const h = 46
    rr(ctx, d.x, y, w, h, 8)
    ctx.fillStyle = '#F8FAFC'
    ctx.fill()
    ctx.strokeStyle = '#E1E8EF'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, d.title, d.x + 9, y + 10, { fs: 8.2, weight: 800, color: d.color })
    const y0 = y + 30
    const x1 = d.x + 16
    const x2 = d.x + w - 16
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.35)'
    ctx.lineWidth = 0.9
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(x1, y0)
    ctx.lineTo(x2, y0)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.strokeStyle = d.color
    ctx.lineWidth = 2.1
    ctx.lineJoin = 'round'
    ctx.beginPath()
    const N = 48
    for (let i = 0; i <= N; i++) {
      const u = i / N
      const yy = y0 - A_M * Math.sin(2 * Math.PI * u - d.dir * om * t)
      const xx = x1 + (x2 - x1) * u
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
  })

  /* 合成驻波 */
  const PY = TOP + 78
  const PW = 580
  const PH = 114
  rr(ctx, -290, PY, PW, PH, 8)
  ctx.fillStyle = '#FFFDF8'
  ctx.fill()
  ctx.strokeStyle = '#E6D9BE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '合成驻波（波节不动，波腹振幅最大）', -279, PY + 12, { fs: 8.4, weight: 800, color: '#37474F' })

  const cy = PY + 58
  const sx1 = -180
  const sx2 = 180
  const AC = 24
  /* 包络虚线 */
  ctx.save()
  ctx.strokeStyle = 'rgba(198,40,40,0.38)'
  ctx.lineWidth = 1.1
  ctx.setLineDash([4, 3])
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    for (let i = 0; i <= 96; i++) {
      const u = i / 96
      const yy = cy - sgn * AC * Math.sin(2 * Math.PI * u)
      const xx = sx1 + (sx2 - sx1) * u
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  /* 平衡位置 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.3)'
  ctx.lineWidth = 0.9
  ctx.beginPath()
  ctx.moveTo(sx1, cy)
  ctx.lineTo(sx2, cy)
  ctx.stroke()
  ctx.restore()
  /* 驻波曲线 */
  ctx.save()
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 2.6
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 120; i++) {
    const u = i / 120
    const yy = cy - AC * Math.sin(2 * Math.PI * u) * Math.cos(om * t)
    const xx = sx1 + (sx2 - sx1) * u
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
  ctx.restore()
  /* 波节（−180, 0, 180） */
  for (const u of [0, 0.5, 1]) {
    const xx = sx1 + (sx2 - sx1) * u
    ctx.beginPath()
    ctx.arc(xx, cy, 4.2, 0, Math.PI * 2)
    ctx.fillStyle = C_BLUE
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.4
    ctx.stroke()
  }
  /* 波腹（−90, 90） */
  for (const u of [0.25, 0.75]) {
    const xx = sx1 + (sx2 - sx1) * u
    const yy = cy - AC * Math.sin(2 * Math.PI * u) * Math.cos(om * t)
    const pul = 1 + 0.18 * Math.abs(Math.sin(om * t))
    ctx.beginPath()
    ctx.arc(xx, yy, 4.2 * pul, 0, Math.PI * 2)
    ctx.fillStyle = C_RED
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(xx, cy, 9 * pul, 0, Math.PI * 2)
    ctx.strokeStyle = 'rgba(198,40,40,0.35)'
    ctx.lineWidth = 1.1
    ctx.stroke()
  }
  /* 顶部标签：波腹 / 波节 / 波腹 */
  lbl(ctx, '波腹', -90, PY + 27, { fs: 7.8, weight: 800, color: C_RED, align: 'center' })
  lbl(ctx, '波节', 0, PY + 27, { fs: 7.8, weight: 800, color: C_BLUE, align: 'center' })
  lbl(ctx, '波腹', 90, PY + 27, { fs: 7.8, weight: 800, color: C_RED, align: 'center' })
  /* λ 括号 */
  bracket(ctx, sx1, sx2, PY + PH - 16, { color: '#546E7A' })
  lbl(ctx, 'λ（一个完整波长 = 弦长 L）', 0, PY + PH - 9, { fs: 7.2, weight: 700, color: '#546E7A', align: 'center' })

  /* 底部三卡 */
  const by = 76
  const bh = 40
  const boxes = [
    { x: -300, w: 196, title: '波节', color: C_BLUE, t1: '两列波在此处始终抵消，振幅 = 0' },
    { x: -98, w: 196, title: '波腹', color: C_RED, t1: '两列波在此处始终加强，振幅最大 = 2A' },
    { x: 104, w: 196, title: '相邻波节间距', color: C_ORANGE, t1: 'λ/2（相邻波腹间距也是 λ/2）' },
  ]
  boxes.forEach(b => {
    rr(ctx, b.x, by, b.w, bh, 8)
    ctx.fillStyle = '#FFFFFF'
    ctx.fill()
    ctx.strokeStyle = '#CFD8DC'
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, b.title, b.x + 10, by + 13, { fs: 8.8, weight: 800, color: b.color })
    lbl(ctx, b.t1, b.x + 10, by + 28, { fs: 7.8, weight: 600, color: '#546E7A' })
  })
  lbl(ctx, '驻波 = 入射波 + 反射波；波形原地振动、不向前平移（慢动示意 0.55 Hz）', 0, 131, { fs: 8.4, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ② 驻波条件：f = n·f₁（L = n·λ/2）
 * ============================================================ */
function drawStep1(ctx, st) {
  const TOP = -132
  const PH = 238
  const LX = -300
  const LW = 404
  card(ctx, LX, TOP, LW, PH)
  lbl(ctx, '两端固定的弦：L = 0.60 m，v = 120 m/s，f₁ = 100 Hz', LX + 11, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })

  const x1 = -262
  const x2 = 82
  const span = x2 - x1
  const cy = 2
  const A = 42
  const cur = st.cur >= 0 ? ST1[st.cur] : null

  /* L 括号 */
  bracket(ctx, x1, x2, -84, { color: '#546E7A' })
  lbl(ctx, 'L = 0.60 m', (x1 + x2) / 2, -93, { fs: 8.2, weight: 800, color: '#546E7A', align: 'center', font: MONO })

  /* 固定端支座 */
  for (const [px, dir] of [[x1, -1], [x2, 1]]) {
    /* 墙 */
    ctx.fillStyle = '#ECEFF1'
    rr(ctx, px + dir * 2 - (dir < 0 ? 0 : 0) - 3 - (dir < 0 ? 8 : 0), cy - 24, 11, 48, 2)
    ctx.fill()
    ctx.strokeStyle = '#546E7A'
    ctx.lineWidth = 1.4
    ctx.stroke()
    ctx.save()
    ctx.strokeStyle = '#78909C'
    ctx.lineWidth = 1
    for (let i = 0; i < 5; i++) {
      const yy = cy - 20 + i * 10
      ctx.beginPath()
      ctx.moveTo(px + dir * 10, yy)
      ctx.lineTo(px + dir * 16, yy + 5)
      ctx.stroke()
    }
    ctx.restore()
    /* 固定点 */
    ctx.beginPath()
    ctx.arc(px, cy, 3.6, 0, Math.PI * 2)
    ctx.fillStyle = INK
    ctx.fill()
  }

  if (!cur) {
    /* 静止直线 */
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x1, cy)
    ctx.lineTo(x2, cy)
    ctx.stroke()
    ctx.restore()
    lbl(ctx, '点下方按钮：驱动频率依次取 f₁、f₂、f₃', LX + LW / 2, cy + 68, { fs: 8.6, weight: 700, color: '#90A4AE', align: 'center' })
    lbl(ctx, '看弦上出现几个波腹，并记录对应的波长 λ', LX + LW / 2, cy + 86, { fs: 8.0, weight: 600, color: '#90A4AE', align: 'center' })
  } else {
    const n = cur.n
    const phase = 2 * Math.PI * 1.6 * st.time
    const waveY = u => cy - A * Math.sin(n * Math.PI * u) * Math.cos(phase)
    /* 包络虚线 */
    ctx.save()
    ctx.strokeStyle = 'rgba(21,101,192,0.30)'
    ctx.lineWidth = 1.1
    ctx.setLineDash([4, 3])
    for (const sgn of [-1, 1]) {
      ctx.beginPath()
      for (let i = 0; i <= 120; i++) {
        const u = i / 120
        const yy = cy - sgn * A * Math.abs(Math.sin(n * Math.PI * u))
        const xx = x1 + span * u
        if (i === 0) ctx.moveTo(xx, yy)
        else ctx.lineTo(xx, yy)
      }
      ctx.stroke()
    }
    ctx.restore()
    /* 平衡位置 */
    ctx.save()
    ctx.strokeStyle = 'rgba(120,144,156,0.35)'
    ctx.lineWidth = 0.9
    ctx.beginPath()
    ctx.moveTo(x1, cy)
    ctx.lineTo(x2, cy)
    ctx.stroke()
    ctx.restore()
    /* 驻波 */
    ctx.save()
    ctx.strokeStyle = C_BLUE
    ctx.lineWidth = 2.7
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i <= 180; i++) {
      const u = i / 180
      const xx = x1 + span * u
      const yy = waveY(u)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
    /* 波节点 */
    for (let k = 0; k <= n; k++) {
      const xx = x1 + (span * k) / n
      ctx.beginPath()
      ctx.arc(xx, cy, 3.6, 0, Math.PI * 2)
      ctx.fillStyle = C_BLUE
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
    /* 波腹点 */
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n
      const xx = x1 + span * u
      const yy = waveY(u)
      const pul = 1 + 0.18 * Math.abs(Math.cos(phase))
      ctx.beginPath()
      ctx.arc(xx, yy, 3.8 * pul, 0, Math.PI * 2)
      ctx.fillStyle = C_RED
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1.3
      ctx.stroke()
    }
    /* λ/2 括号（第一个波环） */
    const loopW = span / n
    bracket(ctx, x1, x1 + loopW, 62, { color: C_ORANGE })
    lbl(ctx, `λ/2 = L/n = ${(L0 / n).toFixed(2)} m`, x1 + loopW / 2, 74, { fs: 8.0, weight: 800, color: C_ORANGE, align: 'center', font: MONO })
    /* 图例（放在卡片底部，与慢动说明错开两行，避免重叠） */
    lbl(ctx, `● 波节（始终不动）：${n + 1} 个`, x1, 87, { fs: 7.8, weight: 700, color: C_BLUE })
    lbl(ctx, `● 波腹（振幅最大）：${n} 个`, x1 + 180, 87, { fs: 7.8, weight: 700, color: C_RED })
  }
  lbl(ctx, '画面为慢动示意：实际 f = 100~300 Hz（周期 10~3.3 ms），音效频率为真实值', LX + LW / 2, 100, { fs: 7.2, weight: 600, color: '#90A4AE', align: 'center' })

  /* ---- 右卡：驱动频率与阶数 ---- */
  const RX = 112
  const RW = 188
  card(ctx, RX, TOP, RW, PH)
  lbl(ctx, '驱动频率与阶数', RX + 11, TOP + 15, { fs: 9.4, weight: 800, color: '#37474F' })
  if (cur) {
    lbl(ctx, `${cur.f} Hz`, RX + 11, TOP + 44, { fs: 25, weight: 800, color: C_BLUE, font: MONO })
    lbl(ctx, 'f = n · f₁', RX + 12, TOP + 65, { fs: 7.8, weight: 700, color: '#78909C', font: MONO })
    tag(ctx, RX + 11, TOP + 76, `第 ${cur.n} 阶谐波`, { bg: '#FFF3E0', stroke: '#FFB74D', color: C_ORANGE, fs: 10, h: 20, padX: 8 })
  } else {
    lbl(ctx, '— Hz', RX + 11, TOP + 44, { fs: 25, weight: 800, color: '#B0BEC5', font: MONO })
    lbl(ctx, 'f = n · f₁', RX + 12, TOP + 65, { fs: 7.8, weight: 700, color: '#78909C', font: MONO })
  }
  const list = [
    { n: 1, sub: '₁', f: 100 },
    { n: 2, sub: '₂', f: 200 },
    { n: 3, sub: '₃', f: 300 },
  ]
  list.forEach((it, i) => {
    const yy = TOP + 112 + i * 21
    const on = cur && cur.n === it.n
    const played = st.time >= ST1[i].t0
    lbl(ctx, `f${it.sub} = ${it.f} Hz`, RX + 12, yy, { fs: 9.4, weight: on ? 800 : 700, color: on ? C_ORANGE : played ? '#37474F' : '#90A4AE', font: MONO })
    if (on) lbl(ctx, '● 当前', RX + RW - 10, yy, { fs: 7.4, weight: 800, color: C_ORANGE, align: 'right' })
    else if (played) lbl(ctx, '✓', RX + RW - 12, yy, { fs: 8.6, weight: 800, color: C_GREEN, align: 'right' })
  })
  /* 结论小框 */
  const bx = RX + 9
  const by = TOP + 170
  const bw = RW - 18
  rr(ctx, bx, by, bw, 56, 8)
  ctx.fillStyle = '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  if (cur) {
    const lam = (2 * L0) / cur.n
    lbl(ctx, '驻波条件：L = n·λ/2', bx + 8, by + 13, { fs: 7.8, weight: 800, color: '#37474F' })
    lbl(ctx, `λ = 2L/n = ${lam.toFixed(2)} m`, bx + 8, by + 28, { fs: 8.0, weight: 800, color: C_BLUE, font: MONO })
    lbl(ctx, `f${'₁₂₃'[cur.n - 1]} = ${cur.n}·f₁ = ${cur.f} Hz`, bx + 8, by + 43, { fs: 8.0, weight: 800, color: C_ORANGE, font: MONO })
  } else {
    lbl(ctx, '驻波条件：L = n·λ/2', bx + 8, by + 20, { fs: 7.8, weight: 800, color: '#546E7A' })
    lbl(ctx, 'f_n = n·v/(2L) = n·f₁', bx + 8, by + 36, { fs: 7.8, weight: 700, color: '#78909C', font: MONO })
  }

  lbl(ctx, '两端固定的弦：只有 f = n·f₁（即 L = n·λ/2，n = 1,2,3…）才能形成稳定的驻波', 0, 123, { fs: 9.0, weight: 800, color: '#263238', align: 'center' })
  lbl(ctx, 'f₁ = v/(2L) = 100 Hz 叫基频（1 次谐波）；f₂ = 2f₁、f₃ = 3f₁ 叫 2 次、3 次谐波（泛音）', 0, 139, { fs: 8.0, weight: 600, color: '#607D8B', align: 'center' })
}

/* ============================================================
 * 步骤 ③ 控制变量：f 与 L、T 的关系
 * ============================================================ */
function miniChart(ctx, x, y, w, h, {
  title, xMin, xMax, yMax, xticks, yticks, xLabel, yLabel, curve, dot, dotColor, dotOf,
}) {
  rr(ctx, x, y, w, h, 9)
  ctx.fillStyle = '#FFFFFF'
  ctx.fill()
  ctx.strokeStyle = '#CFD8DC'
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, title, x + 9, y + 12, { fs: 7.8, weight: 800, color: '#37474F' })

  const px0 = x + 30
  const py0 = y + 24
  const pw = w - 30 - 12
  const ph = h - 24 - 20
  const xOf = v => px0 + ((v - xMin) / (xMax - xMin)) * pw
  const yOf = v => py0 + ph - (Math.min(v, yMax) / yMax) * ph

  /* 网格 */
  ctx.save()
  ctx.strokeStyle = 'rgba(120,144,156,0.16)'
  ctx.lineWidth = 0.8
  for (const t of yticks) {
    ctx.beginPath()
    ctx.moveTo(px0, yOf(t))
    ctx.lineTo(px0 + pw, yOf(t))
    ctx.stroke()
  }
  ctx.restore()
  /* 坐标轴 */
  ctx.save()
  ctx.strokeStyle = '#78909C'
  ctx.lineWidth = 1.1
  ctx.beginPath()
  ctx.moveTo(px0, py0)
  ctx.lineTo(px0, py0 + ph)
  ctx.lineTo(px0 + pw, py0 + ph)
  ctx.stroke()
  ctx.restore()
  for (const t of xticks) {
    lbl(ctx, `${t}`, xOf(t), py0 + ph + 9, { fs: 5.8, weight: 700, color: '#78909C', align: 'center', font: MONO })
  }
  for (const t of yticks) {
    lbl(ctx, `${t}`, px0 - 4, yOf(t), { fs: 5.8, weight: 700, color: '#78909C', align: 'right', font: MONO })
  }
  lbl(ctx, '0', px0 - 4, py0 + ph, { fs: 5.8, weight: 700, color: '#78909C', align: 'right', font: MONO })
  lbl(ctx, xLabel, px0 + pw - 1, py0 + ph - 7, { fs: 5.8, weight: 700, color: '#90A4AE', align: 'right' })
  /* 纵轴单位放到最高刻度下方，避免与顶部刻度数字重叠 */
  lbl(ctx, yLabel, px0 - 22, py0 + 12, { fs: 5.8, weight: 700, color: '#78909C' })

  /* 曲线 */
  ctx.save()
  ctx.beginPath()
  ctx.rect(px0, py0, pw, ph)
  ctx.clip()
  ctx.strokeStyle = '#90CAF9'
  ctx.lineWidth = 2.1
  ctx.lineJoin = 'round'
  ctx.beginPath()
  const N = 80
  let started = false
  for (let i = 0; i <= N; i++) {
    const xv = xMin + ((xMax - xMin) * i) / N
    const yv = curve(xv)
    if (yv > yMax * 1.02 || yv < 0) { started = false; continue }
    const xx = xOf(xv)
    const yy = yOf(yv)
    if (!started) { ctx.moveTo(xx, yy); started = true } else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
  /* 当前点 */
  if (dot) {
    const dx = xOf(dot.x)
    const dy = yOf(dot.y)
    ctx.fillStyle = 'rgba(0,0,0,0)'
    ctx.strokeStyle = dotColor || C_RED
    ctx.lineWidth = 1
    ctx.setLineDash([3, 3])
    ctx.beginPath()
    ctx.moveTo(dx, dy)
    ctx.lineTo(dx, py0 + ph)
    ctx.moveTo(dx, dy)
    ctx.lineTo(px0, dy)
    ctx.stroke()
    ctx.setLineDash([])
    ctx.beginPath()
    ctx.arc(dx, dy, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = dotColor || C_RED
    ctx.fill()
    ctx.strokeStyle = '#fff'
    ctx.lineWidth = 1.4
    ctx.stroke()
    if (dotOf) {
      const tx = Math.min(dx + 8, px0 + pw - 54)
      lbl(ctx, dotOf, tx, Math.max(dy - 8, py0 + 6), { fs: 6.8, weight: 800, color: dotColor || C_RED, font: MONO })
    }
  }
  ctx.restore()
}

function drawStep2(ctx, st) {
  const TOP = -132
  const PH = 252
  const LX = -300
  const LW = 344
  card(ctx, LX, TOP, LW, PH)
  lbl(ctx, '控制变量：只改变弦长 L 或张力 T，看基频 f₁ 如何变化', LX + 11, TOP + 15, { fs: 8.4, weight: 800, color: '#37474F' })

  const activeA = st.stage === 'A'
  const activeB = st.stage === 'B'
  const fCol = activeA ? C_RED : activeB ? C_PURPLE : C_BLUE
  lbl(ctx, `f₁ = ${st.f1.toFixed(1)} Hz`, LX + 11, TOP + 44, { fs: 22, weight: 800, color: fCol, font: MONO })
  lbl(ctx, `L = ${st.L.toFixed(2)} m   T = ${st.T.toFixed(1)} N   v = ${st.v.toFixed(1)} m/s`, LX + 12, TOP + 66, { fs: 8.0, weight: 700, color: '#455A64', font: MONO })

  /* 弦音计示意 */
  const SX0 = -280
  const SC = 300 // px / m
  const xL = SX0
  const xB = SX0 + SC * st.L
  const stringY = -22
  const boxTop = 6
  const boxBot = 46
  const boxX0 = -288
  const boxX1 = 28

  /* 木盒 */
  const wg = ctx.createLinearGradient(0, boxTop, 0, boxBot)
  wg.addColorStop(0, '#F4E6CF')
  wg.addColorStop(0.5, '#E5D0AF')
  wg.addColorStop(1, '#C9AE87')
  rr(ctx, boxX0, boxTop, boxX1 - boxX0, boxBot - boxTop, 4)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 刻度尺 */
  const ry0 = boxTop + 4
  const ry1 = boxTop + 15
  ctx.fillStyle = '#FFFBF0'
  ctx.fillRect(boxX0 + 4, ry0, boxX1 - boxX0 - 8, ry1 - ry0)
  ctx.strokeStyle = 'rgba(47,42,38,0.5)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(boxX0 + 4, ry0, boxX1 - boxX0 - 8, ry1 - ry0)
  for (let i = 0; i <= 10; i++) {
    const xx = SX0 + i * (SC / 10)
    ctx.strokeStyle = INK
    ctx.lineWidth = i % 2 === 0 ? 1 : 0.7
    ctx.beginPath()
    ctx.moveTo(xx, ry0)
    ctx.lineTo(xx, ry0 + (i % 2 === 0 ? 6 : 4))
    ctx.stroke()
    if (i % 2 === 0) {
      lbl(ctx, `${(i * 0.1).toFixed(1)}`, xx, ry1 + 8, { fs: 5.8, weight: 700, color: '#5D4037', align: 'center', font: MONO })
    }
  }
  lbl(ctx, 'm', boxX1 - 8, ry1 + 8, { fs: 5.8, weight: 700, color: '#8D6E63', align: 'right' })
  /* 桌面线 */
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(boxX0 - 4, boxBot + 1)
  ctx.lineTo(boxX1 + 6, boxBot + 1)
  ctx.stroke()
  ctx.restore()

  /* L 括号 */
  bracket(ctx, xL, xB, -44, { color: '#546E7A' })
  lbl(ctx, `L = ${st.L.toFixed(2)} m`, (xL + xB) / 2, -53, { fs: 7.8, weight: 800, color: '#546E7A', align: 'center', font: MONO })

  /* 左固定端 */
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, xL - 7, stringY - 4, 7, boxTop - stringY + 4, 1.5)
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 桥码 B */
  ctx.beginPath()
  ctx.moveTo(xB - 7, boxTop)
  ctx.lineTo(xB + 7, boxTop)
  ctx.lineTo(xB, stringY)
  ctx.closePath()
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.3
  ctx.stroke()
  lbl(ctx, 'B', xB, stringY - 8, { fs: 7.4, weight: 800, color: '#37474F', align: 'center' })

  /* 驻波（基频 n=1） */
  const phase = 2 * Math.PI * 1.4 * st.time
  const A = 14
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.28)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const u = i / 60
      const xx = xL + (xB - xL) * u
      const yy = stringY - sgn * A * Math.abs(Math.sin(Math.PI * u))
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()
  ctx.save()
  ctx.strokeStyle = C_BLUE
  ctx.lineWidth = 2.4
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let i = 0; i <= 80; i++) {
    const u = i / 80
    const xx = xL + (xB - xL) * u
    const yy = stringY - A * Math.sin(Math.PI * u) * Math.cos(phase)
    if (i === 0) ctx.moveTo(xx, yy)
    else ctx.lineTo(xx, yy)
  }
  ctx.stroke()
  ctx.restore()
  /* 波腹点 */
  const ax = (xL + xB) / 2
  const ay = stringY - A * Math.cos(phase)
  ctx.beginPath()
  ctx.arc(ax, ay, 3.4, 0, Math.PI * 2)
  ctx.fillStyle = C_RED
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 1.2
  ctx.stroke()

  /* 说明文字 */
  let line1 = '点下方按钮：先只改变弦长 L，再只改变张力 T'
  let line2 = 'A 组：T、μ 不变，L 0.80 → 0.40 m　｜　B 组：L、μ 不变，T 14.4 → 57.6 N'
  if (activeA) {
    line1 = `L：0.80 → 0.40 m（减半） ⇒ f₁：75.0 → 150.0 Hz（变为 2 倍）`
    line2 = 'T、μ 不变：f₁ ∝ 1/L —— 弦越短，音调越高'
  } else if (activeB) {
    line1 = `T：14.4 → 57.6 N（×4）⇒ v：120 → 240 m/s`
    line2 = 'L、μ 不变：v ∝ √T，f₁ = v/(2L) ∝ √T（变为 2 倍）—— 弦越紧，音调越高'
  } else if (st.done) {
    line1 = 'A 组：L 减半 → f₁ 加倍；B 组：T 变 4 倍 → v 加倍 → f₁ 加倍'
    line2 = 'f₁ = (1/2L)·√(T/μ)：弦越短、张力越大、线密度越小，基频越高'
  }
  lbl(ctx, line1, LX + LW / 2, 72, { fs: 8.4, weight: 800, color: activeA ? C_RED : activeB ? C_PURPLE : '#37474F', align: 'center', font: activeA || activeB ? MONO : FONT })
  lbl(ctx, line2, LX + LW / 2, 88, { fs: 8.0, weight: 600, color: '#546E7A', align: 'center' })

  /* 阶段胶囊 */
  const chipDefs = [
    { label: 'A　改变弦长 L（T、μ 不变）', on: activeA || st.done, x: LX + 10, w: 160, color: C_RED, bg: '#FFEBEE', st: '#EF9A9A' },
    { label: 'B　改变张力 T（L、μ 不变）', on: activeB || st.done, x: LX + 174, w: 160, color: C_PURPLE, bg: '#F3E5F5', st: '#CE93D8' },
  ]
  chipDefs.forEach(c => {
    rr(ctx, c.x, 100, c.w, 22, 11)
    ctx.fillStyle = c.on ? c.bg : '#F5F7FA'
    ctx.fill()
    ctx.strokeStyle = c.on ? c.st : '#DDE3EA'
    ctx.lineWidth = 1.1
    ctx.stroke()
    lbl(ctx, c.label, c.x + c.w / 2, 111.5, { fs: 7.4, weight: 800, color: c.on ? c.color : '#90A4AE', align: 'center' })
  })

  /* ---- 右：两张小图 ---- */
  const RX = 52
  const RW = 248
  miniChart(ctx, RX, TOP, RW, 120, {
    title: 'f₁–L 图像（T、μ 不变 ⇒ f₁ ∝ 1/L）',
    xMin: 0.3, xMax: 1.0, yMax: 200,
    xticks: [0.4, 0.6, 0.8, 1.0], yticks: [100, 200],
    xLabel: 'L / m', yLabel: 'f₁/Hz',
    curve: Lv => V0 / (2 * Lv),
    dot: activeA || !activeB ? { x: st.L, y: st.f1 } : null,
    dotColor: C_RED,
    dotOf: activeA ? `${st.f1.toFixed(0)}Hz` : '',
  })
  miniChart(ctx, RX, TOP + 128, RW, 124, {
    title: 'f₁–T 图像（L、μ 不变 ⇒ f₁ ∝ √T）',
    xMin: 0, xMax: 60, yMax: 200,
    xticks: [20, 40, 60], yticks: [100, 200],
    xLabel: 'T / N', yLabel: 'f₁/Hz',
    curve: Tv => Math.sqrt(Tv / 0.001) / (2 * L0),
    dot: activeB ? { x: st.T, y: st.f1 } : null,
    dotColor: C_PURPLE,
    dotOf: activeB ? `${st.f1.toFixed(0)}Hz` : '',
  })

  lbl(ctx, '弦长越短、张力越大、弦越细，音调越高；波速 v = √(T/μ) 只由 T 和 μ 决定', 0, 139, { fs: 8.2, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 步骤 ④ 弦音计测波长求波速
 * ============================================================ */

function drawStep3(ctx, st) {
  const TOP = -132
  const PH = 252
  const LX = -300
  const LW = 376
  card(ctx, LX, TOP, LW, PH)
  lbl(ctx, '弦音计测波速：驱动 f = 200 Hz，钢丝 μ = 1.0 g/m，砝码 m = 1.0 kg（T = 10 N）', LX + 11, TOP + 15, { fs: 8.2, weight: 800, color: '#37474F' })
  lbl(ctx, '已知 f = 200 Hz，T = 10 N，μ = 1.0 g/m → 理论波速 v = √(T/μ) = 100 m/s', LX + 11, -96, { fs: 8.0, weight: 700, color: '#546E7A' })
  lbl(ctx, '驻波时 L = n·λ/2（λ = 0.50 m）→ L = 0.25 / 0.50 / 0.75 m 对应 n = 1 / 2 / 3', LX + 11, -80, { fs: 8.0, weight: 600, color: '#78909C' })

  const cur = st.cur >= 0 ? ST3[st.cur] : null
  const Lshow = cur ? cur.L : 0.25
  const nShow = cur ? cur.n : 1
  const SX0 = -280
  const SC = 320 // px / m
  const xOf = m => SX0 + m * SC
  const xA = xOf(0.05)
  const xB = xOf(0.05 + Lshow)
  const stringY = 30
  const boxTop = 56
  const boxBot = 96
  const boxX0 = -292
  const boxX1 = 38

  /* 木盒 */
  const wg = ctx.createLinearGradient(0, boxTop, 0, boxBot)
  wg.addColorStop(0, '#F4E6CF')
  wg.addColorStop(0.5, '#E5D0AF')
  wg.addColorStop(1, '#C9AE87')
  rr(ctx, boxX0, boxTop, boxX1 - boxX0, boxBot - boxTop, 4)
  ctx.fillStyle = wg
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  /* 刻度尺 0~0.80 m（每 0.05 m 一格） */
  const ry0 = boxTop + 4
  const ry1 = boxTop + 15
  ctx.fillStyle = '#FFFBF0'
  ctx.fillRect(boxX0 + 4, ry0, boxX1 - boxX0 - 8, ry1 - ry0)
  ctx.strokeStyle = 'rgba(47,42,38,0.5)'
  ctx.lineWidth = 0.8
  ctx.strokeRect(boxX0 + 4, ry0, boxX1 - boxX0 - 8, ry1 - ry0)
  for (let i = 0; i <= 16; i++) {
    const xx = SX0 + i * 0.05 * SC
    if (xx > boxX1 - 4) break
    ctx.strokeStyle = INK
    ctx.lineWidth = i % 2 === 0 ? 1 : 0.7
    ctx.beginPath()
    ctx.moveTo(xx, ry0)
    ctx.lineTo(xx, ry0 + (i % 2 === 0 ? 6 : 4))
    ctx.stroke()
    if (i % 2 === 0 && i > 0 && i < 16) {
      lbl(ctx, `${(i * 0.05).toFixed(1)}`, xx, ry1 + 9, { fs: 5.4, weight: 700, color: '#5D4037', align: 'center', font: MONO })
    }
  }
  lbl(ctx, '0', SX0 - 1, ry1 + 9, { fs: 5.4, weight: 700, color: '#5D4037', align: 'center', font: MONO })
  lbl(ctx, 'm', boxX1 - 7, ry1 + 9, { fs: 5.4, weight: 700, color: '#8D6E63', align: 'right' })
  /* 桌面线 */
  ctx.save()
  ctx.strokeStyle = '#B0BEC5'
  ctx.lineWidth = 1.4
  ctx.beginPath()
  ctx.moveTo(boxX0 - 4, boxBot + 1)
  ctx.lineTo(boxX1 + 10, boxBot + 1)
  ctx.stroke()
  ctx.restore()

  /* L 括号 */
  bracket(ctx, xA, xB, -2, { color: C_ORANGE })
  lbl(ctx, `L = ${Lshow.toFixed(2)} m`, (xA + xB) / 2, -12, { fs: 8.0, weight: 800, color: C_ORANGE, align: 'center', font: MONO })

  /* 固定端（0 m 处弦钉） */
  ctx.fillStyle = '#B0BEC5'
  rr(ctx, xOf(0) - 6, stringY - 5, 8, boxTop - stringY + 5, 1.5)
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.2
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(xOf(0), stringY, 2.6, 0, Math.PI * 2)
  ctx.fillStyle = INK
  ctx.fill()

  /* 桥码 A、B */
  for (const [bx, name, col] of [[xA, 'A', '#78909C'], [xB, 'B', '#546E7A']]) {
    ctx.beginPath()
    ctx.moveTo(bx - 6.5, boxTop)
    ctx.lineTo(bx + 6.5, boxTop)
    ctx.lineTo(bx, stringY)
    ctx.closePath()
    ctx.fillStyle = col
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1.2
    ctx.stroke()
    lbl(ctx, name, bx, stringY - 9, { fs: 7.2, weight: 800, color: '#37474F', align: 'center' })
  }

  /* 滑轮（右端 Ø6 cm，r=10 px） */
  const PXc = 48
  const PYc = 40
  const PR = 10
  ctx.beginPath()
  ctx.arc(PXc, PYc, PR, 0, Math.PI * 2)
  ctx.fillStyle = '#CFD8DC'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PXc, PYc, 3, 0, Math.PI * 2)
  ctx.fillStyle = '#90A4AE'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1
  ctx.stroke()

  /* 砝码盘 + 槽码（1.0 kg = 2 片 0.5 kg） */
  const HX = PXc + PR
  ctx.save()
  ctx.strokeStyle = '#90A4AE'
  ctx.lineWidth = 1.6
  ctx.beginPath()
  ctx.moveTo(HX, PYc)
  ctx.lineTo(HX, 56)
  ctx.stroke()
  ctx.restore()
  rr(ctx, HX - 14, 54, 28, 4, 1.5)
  ctx.fillStyle = '#B0BEC5'
  ctx.fill()
  ctx.strokeStyle = INK
  ctx.lineWidth = 1.1
  ctx.stroke()
  for (let i = 0; i < 2; i++) {
    rr(ctx, HX - 12, 58 + i * 5.4, 24, 4.8, 2)
    const sg = ctx.createLinearGradient(HX - 12, 0, HX + 12, 0)
    sg.addColorStop(0, '#78909C')
    sg.addColorStop(0.4, '#ECEFF1')
    sg.addColorStop(1, '#607D8B')
    ctx.fillStyle = sg
    ctx.fill()
    ctx.strokeStyle = INK
    ctx.lineWidth = 1
    ctx.stroke()
  }
  lbl(ctx, 'm = 1.0 kg', HX, 80, { fs: 6.8, weight: 800, color: '#37474F', align: 'center', font: MONO })
  lbl(ctx, 'T = 10 N', HX, 92, { fs: 6.8, weight: 800, color: C_ORANGE, align: 'center', font: MONO })

  /* 驻波 */
  const phase = 2 * Math.PI * 1.6 * st.time
  const A = 15
  ctx.save()
  ctx.strokeStyle = 'rgba(21,101,192,0.26)'
  ctx.lineWidth = 1
  ctx.setLineDash([3, 3])
  for (const sgn of [-1, 1]) {
    ctx.beginPath()
    for (let i = 0; i <= 60; i++) {
      const u = i / 60
      const xx = xA + (xB - xA) * u
      const yy = stringY - sgn * A * Math.abs(Math.sin(nShow * Math.PI * u))
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
  }
  ctx.restore()

  if (cur) {
    ctx.save()
    ctx.strokeStyle = C_BLUE
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.beginPath()
    for (let i = 0; i <= 120; i++) {
      const u = i / 120
      const xx = xA + (xB - xA) * u
      const yy = stringY - A * Math.sin(nShow * Math.PI * u) * Math.cos(phase)
      if (i === 0) ctx.moveTo(xx, yy)
      else ctx.lineTo(xx, yy)
    }
    ctx.stroke()
    ctx.restore()
    /* 节点 & 波腹 */
    for (let k = 0; k <= nShow; k++) {
      const xx = xA + ((xB - xA) * k) / nShow
      ctx.beginPath()
      ctx.arc(xx, stringY, 2.8, 0, Math.PI * 2)
      ctx.fillStyle = C_BLUE
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1
      ctx.stroke()
    }
    for (let k = 0; k < nShow; k++) {
      const u = (k + 0.5) / nShow
      const xx = xA + (xB - xA) * u
      const yy = stringY - A * Math.sin(nShow * Math.PI * u) * Math.cos(phase)
      ctx.beginPath()
      ctx.arc(xx, yy, 3, 0, Math.PI * 2)
      ctx.fillStyle = C_RED
      ctx.fill()
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 1
      ctx.stroke()
    }
  }

  /* 弦线（固定端 → A → B → 滑轮顶 → 绕滑轮 → 竖直向下） */
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  //  vibrating segment is drawn with waveform: draw base segments separately
  ctx.strokeStyle = '#2E7D32'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.moveTo(xOf(0), stringY)
  ctx.lineTo(xA, stringY)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(xB, stringY)
  ctx.lineTo(PXc, PYc - PR)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(PXc, PYc, PR, -Math.PI / 2, 0)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(HX, PYc)
  ctx.lineTo(HX, 54)
  ctx.stroke()
  ctx.restore()
  /* 振动段（不振动时画直线） */
  if (!cur) {
    ctx.save()
    ctx.strokeStyle = '#2E7D32'
    ctx.lineWidth = 2.2
    ctx.beginPath()
    ctx.moveTo(xA, stringY)
    ctx.lineTo(xB, stringY)
    ctx.stroke()
    ctx.restore()
  }

  /* 底部结论行 */
  const lam = (2 * Lshow) / nShow
  lbl(ctx, cur ? `n = ${nShow}：λ = 2L/n = ${lam.toFixed(2)} m  →  v = f·λ = 200 × ${lam.toFixed(2)} = ${(S3_F * lam).toFixed(0)} m/s` : '点下方按钮：移动桥码 B，在 L = 0.25 / 0.50 / 0.75 m 处找驻波',
    LX + LW / 2, 112, { fs: 8.2, weight: 800, color: cur ? C_BLUE : '#90A4AE', align: 'center', font: cur ? MONO : FONT })

  /* ---- 右卡：数据记录 ---- */
  const RX = 84
  const RW = 216
  card(ctx, RX, TOP, RW, PH)
  lbl(ctx, '📋 数据记录（f = 200 Hz）', RX + 10, TOP + 15, { fs: 9.0, weight: 800, color: '#37474F' })
  const cols = [RX + 20, RX + 54, RX + 102, RX + 166]
  const headers = ['n', 'L / m', 'λ / m', 'v /(m·s⁻¹)']
  lbl(ctx, headers[0], cols[0], TOP + 36, { fs: 7.2, weight: 800, color: '#1565C0', align: 'center' })
  lbl(ctx, headers[1], cols[1], TOP + 36, { fs: 7.2, weight: 800, color: '#1565C0', align: 'center' })
  lbl(ctx, headers[2], cols[2], TOP + 36, { fs: 7.2, weight: 800, color: '#1565C0', align: 'center' })
  lbl(ctx, headers[3], cols[3], TOP + 36, { fs: 7.2, weight: 800, color: '#1565C0', align: 'center' })
  ctx.save()
  ctx.strokeStyle = '#C9DAF0'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(RX + 8, TOP + 44)
  ctx.lineTo(RX + RW - 8, TOP + 44)
  ctx.stroke()
  ctx.restore()
  ST3.forEach((s, i) => {
    const yy = TOP + 56 + i * 22
    const on = cur && cur.n === s.n
    const has = st.played[i]
    if (on) {
      rr(ctx, RX + 7, yy - 10, RW - 14, 20, 5)
      ctx.fillStyle = '#FFF3E0'
      ctx.fill()
    }
    const lamr = (2 * s.L) / s.n
    const vtext = has ? ['1', '2', '3'][i] : '—'
    const vals = has ? [vtext, s.L.toFixed(2), lamr.toFixed(2), (S3_F * lamr).toFixed(0)] : ['—', '—', '—', '—']
    vals.forEach((v, k) => {
      lbl(ctx, v, cols[k], yy, { fs: 8.4, weight: has ? 800 : 600, color: has ? (on ? C_ORANGE : '#37474F') : '#B0BEC5', align: 'center', font: MONO })
    })
  })
  ctx.save()
  ctx.strokeStyle = '#C9DAF0'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(RX + 8, TOP + 104)
  ctx.lineTo(RX + RW - 8, TOP + 104)
  ctx.stroke()
  ctx.restore()

  /* 结论框 */
  const done = st.done
  const bxx = RX + 8
  const byy = TOP + 112
  const bww = RW - 16
  rr(ctx, bxx, byy, bww, 70, 8)
  ctx.fillStyle = done ? '#F1F8E9' : '#F8FAFC'
  ctx.fill()
  ctx.strokeStyle = done ? '#A5D6A7' : '#E1E8EF'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '结论（λ 都相同）', bxx + 8, byy + 12, { fs: 7.8, weight: 800, color: done ? C_GREEN : '#546E7A' })
  lbl(ctx, 'λ = 0.50 m', bxx + 8, byy + 27, { fs: 9.4, weight: 800, color: done ? C_GREEN : '#78909C', font: MONO })
  lbl(ctx, 'v = f·λ = 200 × 0.50 = 100 m/s', bxx + 8, byy + 42, { fs: 7.8, weight: 800, color: done ? C_GREEN : '#78909C', font: MONO })
  lbl(ctx, '验算：√(T/μ) = √(10/0.001) = 100 m/s ✓', bxx + 8, byy + 57, { fs: 7.6, weight: 700, color: done ? C_GREEN : '#78909C', font: MONO })

  /* 原理框 */
  const pyy = TOP + 188
  rr(ctx, bxx, pyy, bww, 54, 8)
  ctx.fillStyle = '#FFFDF8'
  ctx.fill()
  ctx.strokeStyle = '#E6D9BE'
  ctx.lineWidth = 1.1
  ctx.stroke()
  lbl(ctx, '弦音计原理', bxx + 8, pyy + 11, { fs: 7.8, weight: 800, color: '#8A5A00' })
  lbl(ctx, '· 桥码间距 = 有效弦长 L；砝码 T = mg', bxx + 8, pyy + 25, { fs: 7.2, weight: 600, color: '#5D4A1F' })
  lbl(ctx, '· 数波腹得 n → λ = 2L/n → v = f·λ', bxx + 8, pyy + 37, { fs: 7.2, weight: 600, color: '#5D4A1F' })
  lbl(ctx, '· 已取 g = 10 N/kg；反推 μ = T/v²', bxx + 8, pyy + 48, { fs: 7.2, weight: 600, color: '#5D4A1F' })

  lbl(ctx, '弦音计：两个桥码之间为有效弦长 L；挂砝码提供张力 T = mg；驱动器提供已知频率 f', 0, 139, { fs: 8.2, weight: 700, color: '#455A64', align: 'center' })
}

/* ============================================================
 * 场景总绘制
 * ============================================================ */
function drawScene(ctx, R, st, step) {
  const W = R.W
  const H = R.H
  ctx.fillStyle = '#F8FAFC'
  ctx.fillRect(-W / 2, -H / 2, W, H)
  const sky = ctx.createLinearGradient(0, -190, 0, 120)
  sky.addColorStop(0, '#EEF5FB')
  sky.addColorStop(1, '#F9FCFE')
  ctx.fillStyle = sky
  ctx.fillRect(-310, -190, 620, 310)

  ctx.fillStyle = INK
  ctx.font = `800 15px ${FONT}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText('弦振动与驻波 · 实验演示', -300, -177)
  tag(ctx, -300, -166, STEPS[step].name, {
    bg: '#FFF8E7', stroke: '#E6C37A', color: '#8A5A00', fs: 10.5, h: 21,
  })

  if (step === 0) drawStep0(ctx, st)
  else if (step === 1) drawStep1(ctx, st)
  else if (step === 2) drawStep2(ctx, st)
  else drawStep3(ctx, st)

  /* 底部总结胶囊（长句自动缩字号） */
  const sum = summaryText(step, st)
  const chipFont = fs => `700 ${fs}px ${FONT}`
  ctx.save()
  ctx.font = chipFont(10.5)
  const rawW = ctx.measureText(sum).width
  const sumFs = rawW + 30 > 586 ? Math.max(6.8, (10.5 * (586 - 30)) / rawW) : 10.5
  ctx.font = chipFont(sumFs)
  const sumW = Math.min(586, ctx.measureText(sum).width + 30)
  ctx.restore()
  chip(ctx, 0, 172, sumW, 24, sum, {
    fill: 'rgba(255,255,255,0.95)',
    stroke: 'rgba(120,144,156,0.45)',
    color: '#37474F',
    fs: sumFs,
  })
}

/* ================= React 组件 ================= */

export default function SoundStringScene() {
  const canvasRef = useRef(null)
  const animRef = useRef(null)
  const toneRef = useRef(null)
  const S = useRef({ tab: 1, step: 0, t: 0, run: false, fired: {}, lastHold: 'off' })
  const getTone = () => {
    if (!toneRef.current) toneRef.current = createStringTone()
    return toneRef.current
  }

  const [tab, setTab] = useState(1)
  const compact = useCompactUI()
  const [portrait, setPortrait] = useState(() => typeof window !== 'undefined'
    && window.matchMedia('(orientation: portrait)').matches)
  const [, setUi] = useState(0)
  const bump = () => setUi(v => v + 1)
  const [labKey, setLabKey] = useState(0)
  const lastKey = useRef('')

  useEffect(() => {
    const onResize = () => setPortrait(window.matchMedia('(orientation: portrait)').matches)
    window.addEventListener('resize', onResize)
    window.addEventListener('orientationchange', onResize)
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('orientationchange', onResize)
    }
  }, [])

  useEffect(() => () => {
    if (toneRef.current) {
      toneRef.current.close()
      toneRef.current = null
    }
  }, [])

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
    const loop = (now) => {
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

      /* 同步音效 */
      const tone = toneRef.current
      if (tone) {
        if (s.run && !st.done) {
          for (const ev of st.events) {
            if (s.t >= ev.t && !s.fired[ev.id]) {
              s.fired[ev.id] = true
              if (ev.kind === 'tick') tone.tick(ev.level || 0.4)
              else if (ev.kind === 'tone' || ev.kind === 'chime') tone.tone(ev.freq, ev.level || 0.5, { dur: ev.dur || 0.6 })
            }
          }
        }
        const hKey = st.hold && st.hold.on ? `${st.hold.freq.toFixed(1)}|${st.hold.level.toFixed(2)}` : 'off'
        if (hKey !== s.lastHold) {
          s.lastHold = hKey
          if (st.hold && st.hold.on) tone.hold(st.hold.freq, st.hold.level)
          else tone.stopHold()
        }
      }

      const phase = st.done ? 'd' : st.running ? 'r' : 'i'
      const key = `${s.step}|${phase}|${st.cur ?? ''}|${st.stage ?? ''}|${st.played ? st.played.map(v => (v ? 1 : 0)).join('') : ''}`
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
      if (toneRef.current) toneRef.current.stop()
      S.current.lastHold = 'off'
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab])

  function chooseStep(i) {
    const s = S.current
    s.step = i
    s.t = 0
    s.run = false
    s.fired = {}
    s.lastHold = 'off'
    if (toneRef.current) toneRef.current.stop()
    lastKey.current = ''
    bump()
  }

  function changeTab(next) {
    S.current.tab = next
    setTab(next)
    if (next === 1) chooseStep(0)
    if (toneRef.current) toneRef.current.stop()
    S.current.lastHold = 'off'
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
      cur.fired = {}
    }
    getTone().unlock()
    bump()
  }

  const PRIMARY_IDLE = [
    '▶ 演示：入射波 + 反射波 → 驻波',
    '▶ 驱动频率 f₁ → f₂ → f₃，看驻波',
    '▶ 只改变 L，再只改变 T，看 f₁ 怎么变',
    '▶ 弦音计：换 L = 0.25 / 0.50 / 0.75 m 找驻波',
  ]
  const PRIMARY_RUN = [
    '入射波 + 反射波 → 叠加成驻波…',
    'f₁ = 100 Hz → f₂ = 200 Hz → f₃ = 300 Hz…',
    '只改变 L：0.80 → 0.40 m…',
    '弦音计：L = 0.25 / 0.50 / 0.75 m…',
  ]
  const primaryLabel = !s.run
    ? PRIMARY_IDLE[step]
    : done
      ? '↺ 再演示一次'
      : PRIMARY_RUN[step]

  const liveItems = step === 0
    ? [
      ['波节', '振幅始终为 0', C_BLUE],
      ['波腹', '振幅最大 = 2A', C_RED],
      ['相邻波节间距', 'λ / 2', C_ORANGE],
    ]
    : step === 1
      ? [
        ['驱动频率 f', st.cur >= 0 ? `${ST1[st.cur].f} Hz` : '— Hz', C_BLUE],
        ['阶数 n', st.cur >= 0 ? `第 ${ST1[st.cur].n} 阶` : '—', C_ORANGE],
        ['波长 λ = 2L/n', st.cur >= 0 ? `${(2 * L0 / ST1[st.cur].n).toFixed(2)} m` : '—', C_GREEN],
      ]
      : step === 2
        ? [
          ['弦长 L', `${st.L.toFixed(2)} m`, C_BLUE],
          ['张力 T', `${st.T.toFixed(1)} N`, C_ORANGE],
          ['基频 f₁', `${st.f1.toFixed(1)} Hz`, C_RED],
        ]
        : [
          ['驱动频率 f', '200 Hz', C_BLUE],
          ['波长 λ = 2L/n', st.cur >= 0 ? `${(2 * ST3[st.cur].L / ST3[st.cur].n).toFixed(2)} m` : '— m', C_ORANGE],
          ['波速 v = f·λ', st.cur >= 0 ? `${(S3_F * 2 * ST3[st.cur].L / ST3[st.cur].n).toFixed(0)} m/s` : '—', C_GREEN],
        ]

  const footNote = step === 0
    ? '驻波 = 入射波 + 反射波；波节不动、波腹振幅最大'
    : step === 1
      ? '两端固定的弦：f = n·f₁，L = n·λ/2'
      : step === 2
        ? 'f₁ = (1/2L)·√(T/μ)：f₁ ∝ 1/L，f₁ ∝ √T'
        : 'λ = 2L/n，v = f·λ = √(T/μ)'

  const title = '弦振动与驻波'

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
        <NbSoundStringLab key={labKey} />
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
                <div style={styles.panelTitle}>🎻 弦振动与驻波</div>
                <div style={styles.panelSub}>入射波与反射波叠加 · 驻波条件 · 基频公式 · 弦音计</div>
              </div>
              <span style={styles.badge}>高中提高</span>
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
                  <span>{k}</span>
                  <b style={{ color }}>{v}</b>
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